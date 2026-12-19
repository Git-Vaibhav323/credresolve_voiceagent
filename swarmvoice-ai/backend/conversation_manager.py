"""
ConversationManager
-------------------
Owns a single simulation session end-to-end:
  • Instantiates agents and the LangGraph workflow
  • Runs the graph as an asyncio background task
  • Calls TTS after every agent turn
  • Broadcasts WebSocket events (agent activity, new messages, KYC updates, analytics)
  • Exposes pause / resume / stop / inject_objection / change_persona controls
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from datetime import datetime
from pathlib import Path
from typing import Optional
from uuid import uuid4

from agents import CustomerAgent, SalesAgent, SupervisorAgent
from agents.graph import GraphState, build_graph
from config import get_settings
from database import save_message, save_session
from models.schemas import (
    AgentActivity,
    AgentRole,
    ConversationMessage,
    ConversationSession,
    ConversationStatus,
    SimulationConfig,
    WSEventType,
)
from ws_manager import ConnectionManager

logger = logging.getLogger(__name__)
settings = get_settings()

# Registry of active managers keyed by session_id
_active_managers: dict[str, "ConversationManager"] = {}


def get_active_manager(session_id: str) -> Optional["ConversationManager"]:
    return _active_managers.get(session_id)


class ConversationManager:
    def __init__(self, config: SimulationConfig, ws: ConnectionManager) -> None:
        self.config = config
        self.ws = ws
        self.session = ConversationSession(config=config)
        self._task: Optional[asyncio.Task] = None
        self._paused = asyncio.Event()
        self._paused.set()          # unpaused by default
        self._stop_flag = False
        self._turn_times: list[float] = []

    # ── Lifecycle ──────────────────────────────────────────────────────────────

    async def start(self) -> str:
        """Initialise agents, start the graph loop, return session_id."""
        sid = self.session.session_id
        _active_managers[sid] = self

        self.session.status = ConversationStatus.RUNNING
        self.session.started_at = datetime.utcnow()

        # Load data files
        products = self._load_json("products.json")
        personas = self._load_json("personas.json")
        product_info = products.get(self.config.product_category.value, {})
        persona = personas.get(self.config.persona_id, personas["hesitant"])

        # Instantiate agents
        self._sales_agent = SalesAgent(
            product_info=product_info,
            language=self.config.language.value,
            persona_label=persona.get("label", "Customer"),
        )
        self._customer_agent = CustomerAgent(
            persona=persona,
            product_category=self.config.product_category.value,
            language=self.config.language.value,
        )
        self._supervisor_agent = SupervisorAgent()

        # Build LangGraph
        self._graph = build_graph(
            sales_agent=self._sales_agent,
            customer_agent=self._customer_agent,
            supervisor_agent=self._supervisor_agent,
            on_sales_message=self._on_sales_message,
            on_customer_message=self._on_customer_message,
            on_supervisor_update=self._on_supervisor_update,
        )

        # Notify clients
        await self.ws.broadcast(sid, WSEventType.SESSION_STARTED, {
            "session_id": sid,
            "config": self.config.model_dump(),
            "persona": {
                "id": persona.get("id"),
                "label": persona.get("label"),
                "communication_style": persona.get("communication_style"),
            },
            "product": {
                "id": self.config.product_category.value,
                "name": product_info.get("name"),
            },
        })

        # Launch graph in background
        self._task = asyncio.create_task(self._run_graph())
        logger.info("Conversation started: session=%s", sid)
        return sid

    async def pause(self) -> None:
        self._paused.clear()
        self.session.status = ConversationStatus.PAUSED
        logger.info("Conversation paused: %s", self.session.session_id)

    async def resume(self) -> None:
        self._paused.set()
        self.session.status = ConversationStatus.RUNNING
        logger.info("Conversation resumed: %s", self.session.session_id)

    async def stop(self) -> None:
        self._stop_flag = True
        self._paused.set()   # unblock if paused
        self.session.status = ConversationStatus.COMPLETED
        self.session.ended_at = datetime.utcnow()
        if self._task and not self._task.done():
            self._task.cancel()
        await self._finalise()
        logger.info("Conversation stopped: %s", self.session.session_id)

    async def inject_objection(self, objection: str) -> None:
        if hasattr(self, "_sales_agent"):
            self._sales_agent.inject_objection(objection)
        logger.info("Objection injected: '%s'", objection)

    async def change_persona(self, persona_id: str) -> None:
        personas = self._load_json("personas.json")
        new_persona = personas.get(persona_id)
        if new_persona and hasattr(self, "_customer_agent"):
            self._customer_agent.change_persona(new_persona)

    # ── Graph execution loop ───────────────────────────────────────────────────

    async def _run_graph(self) -> None:
        sid = self.session.session_id
        initial_state: GraphState = {
            "session_id": sid,
            "turn_number": 0,
            "max_turns": self.config.max_turns,
            "sales_message": "",
            "customer_message": "",
            "supervisor_state": self._supervisor_agent.state.model_dump(),
            "conversation_complete": False,
            "error": None,
        }

        try:
            async for chunk in self._graph.astream(initial_state):
                if self._stop_flag:
                    break
                # Respect pause
                await self._paused.wait()
                if self._stop_flag:
                    break
                # Small natural pause between turns
                await asyncio.sleep(0.5)

        except asyncio.CancelledError:
            logger.info("Graph task cancelled for session %s", sid)
        except Exception as exc:
            logger.error("Graph error session=%s: %s", sid, exc, exc_info=True)
            await self.ws.send_error(sid, str(exc))
        finally:
            if not self._stop_flag:
                await self._finalise()

    # ── Agent callbacks ────────────────────────────────────────────────────────

    async def _on_sales_message(self, session_id: str, text: str) -> None:
        await self._handle_message(session_id, AgentRole.SALES, text)

    async def _on_customer_message(self, session_id: str, text: str) -> None:
        await self._handle_message(session_id, AgentRole.CUSTOMER, text)

    async def _handle_message(self, session_id: str, role: AgentRole, text: str) -> None:
        t0 = time.time()

        # 1. Broadcast "thinking → speaking" activity
        await self.ws.send_agent_activity(session_id, role.value, AgentActivity.THINKING.value, text)

        # 2. Generate TTS
        audio_filename = await self._generate_tts(role, text, session_id)

        # 3. Broadcast speaking state
        await self.ws.send_agent_activity(session_id, role.value, AgentActivity.SPEAKING.value, text)

        # 4. Build message object
        self.session.total_turns += 1
        msg = ConversationMessage(
            session_id=session_id,
            agent=role,
            text=text,
            audio_filename=audio_filename,
            turn_number=self.session.total_turns,
        )
        self.session.messages.append(msg)

        # 5. Track analytics
        elapsed = time.time() - t0
        self._turn_times.append(elapsed)
        self.session.avg_response_time = sum(self._turn_times) / len(self._turn_times)
        if self.session.started_at:
            self.session.duration_seconds = (datetime.utcnow() - self.session.started_at).total_seconds()

        # 6. Persist message
        await save_message(msg.model_dump(mode="json"))

        # 7. Broadcast new message event
        await self.ws.send_new_message(session_id, {
            **msg.model_dump(mode="json"),
            "audio_url": f"/audio/{audio_filename}" if audio_filename else None,
        })

        # 8. Analytics update
        await self.ws.send_analytics(session_id, self._analytics_payload())

        # 9. Reset to listening
        await self.ws.send_agent_activity(session_id, role.value, AgentActivity.IDLE.value)

    async def _on_supervisor_update(self, session_id: str, state_dict: dict) -> None:
        self.session.supervisor_state = self._supervisor_agent.state
        await self.ws.send_supervisor_update(session_id, state_dict)
        # KYC update
        kyc_fields = self._supervisor_agent.state.kyc_data.to_field_list()
        await self.ws.send_kyc_update(session_id, {
            "fields": [f.model_dump() for f in kyc_fields],
            "completion_pct": self._supervisor_agent.state.kyc_data.completion_pct,
        })

    # ── TTS helper ─────────────────────────────────────────────────────────────

    async def _generate_tts(self, role: AgentRole, text: str, session_id: str) -> Optional[str]:
        try:
            from services.tts_service import TTSService
            voice = (
                self.config.sales_voice if role == AgentRole.SALES
                else self.config.customer_voice
            )
            # Use .wav as the base name hint; TTSService may change extension to .mp3
            base_filename = f"{session_id}_{role.value}_{self.session.total_turns}.wav"
            await self.ws.send_agent_activity(
                session_id, role.value, AgentActivity.GENERATING_TTS.value, text
            )
            lang_code = getattr(self.config, "language", None)
            # Map language enum to BCP-47 code for Sarvam TTS
            # Sarvam supports: hi-IN (Hindi/Hinglish), en-IN (English)
            lang_map = {
                "english":  "en-IN",
                "hindi":    "hi-IN",
                "hinglish": "hi-IN",   # Hinglish uses Hindi speech model
            }
            lang_code_str = lang_map.get(
                lang_code.value if hasattr(lang_code, "value") else str(lang_code),
                "hi-IN",
            )
            tts = TTSService()
            # synthesise() returns the ACTUAL filename written (may differ in extension)
            actual_filename = await tts.synthesise(
                text=text,
                voice=voice,
                output_filename=base_filename,
                language_code=lang_code_str,
            )
            return actual_filename
        except Exception as exc:
            logger.warning("TTS failed for turn %d: %s", self.session.total_turns, exc)
            return None

    # ── Finalise ───────────────────────────────────────────────────────────────

    async def _finalise(self) -> None:
        sid = self.session.session_id
        self.session.status = ConversationStatus.COMPLETED
        self.session.ended_at = datetime.utcnow()
        if self.session.started_at:
            self.session.duration_seconds = (
                self.session.ended_at - self.session.started_at
            ).total_seconds()
        self.session.conversation_quality = self._supervisor_agent.state.conversation_quality

        report = self.generate_report()
        await save_session(sid, {
            "session_id": sid,
            "status": self.session.status.value,
            "config": self.config.model_dump(),
            "supervisor_state": self._supervisor_agent.state.model_dump(mode="json"),
            "total_turns": self.session.total_turns,
            "duration_seconds": self.session.duration_seconds,
            "kyc_completion": self._supervisor_agent.state.kyc_data.completion_pct,
            "report": report,
        })
        await self.ws.send_conversation_ended(sid, report)
        _active_managers.pop(sid, None)
        logger.info("Conversation finalised: %s", sid)

    def generate_report(self) -> dict:
        ss = self._supervisor_agent.state if hasattr(self, "_supervisor_agent") else None
        return {
            "session_id": self.session.session_id,
            "status": self.session.status.value,
            "product": self.config.product_category.value,
            "persona": self.config.persona_id,
            "language": self.config.language.value,
            "total_turns": self.session.total_turns,
            "duration_seconds": round(self.session.duration_seconds, 1),
            "avg_response_time": round(self.session.avg_response_time, 2),
            "sales_outcome": ss.sales_outcome if ss else None,
            "customer_interest": ss.customer_interest.value if ss else "medium",
            "sales_stage_reached": ss.sales_stage.value if ss else "greeting",
            "objections_raised": ss.objections_raised if ss else 0,
            "kyc_completion_pct": ss.kyc_data.completion_pct if ss else 0.0,
            "kyc_data": ss.kyc_data.model_dump() if ss else {},
            "conversation_quality": ss.conversation_quality if ss else 0.0,
            "generated_at": datetime.utcnow().isoformat(),
        }

    def _analytics_payload(self) -> dict:
        ss = self._supervisor_agent.state if hasattr(self, "_supervisor_agent") else None
        return {
            "total_turns": self.session.total_turns,
            "duration_seconds": round(self.session.duration_seconds, 1),
            "customer_interest": ss.customer_interest.value if ss else "medium",
            "sales_stage": ss.sales_stage.value if ss else "greeting",
            "objections_raised": ss.objections_raised if ss else 0,
            "kyc_completion": ss.kyc_data.completion_pct if ss else 0.0,
            "conversation_quality": ss.conversation_quality if ss else 0.0,
            "avg_response_time": round(self.session.avg_response_time, 2),
            "sales_outcome": ss.sales_outcome if ss else None,
        }

    # ── Utility ────────────────────────────────────────────────────────────────

    @staticmethod
    def _load_json(filename: str) -> dict:
        path = settings.data_dir / filename
        with open(path) as f:
            return json.load(f)
