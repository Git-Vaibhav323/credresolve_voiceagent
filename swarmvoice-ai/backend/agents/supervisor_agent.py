"""
Supervisor Agent – uses LangGraph to orchestrate the conversation,
track state, extract KYC, and decide when to end the conversation.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any, Optional

from langchain_core.messages import HumanMessage, SystemMessage
from tenacity import retry, stop_after_attempt, wait_exponential

from agents.llm_client import get_llm
from agents.prompts import supervisor_system_prompt
from models.schemas import (
    CustomerInterest,
    KYCData,
    SalesStage,
    SupervisorState,
    AgentRole,
)

logger = logging.getLogger(__name__)


class SupervisorAgent:
    """
    The Supervisor analyses each exchange and maintains a structured JSON state.
    It uses LangGraph-style state transitions (implemented here as explicit state
    management; the full LangGraph graph wires these together in conversation_manager.py).
    """

    def __init__(self) -> None:
        self._llm = get_llm(temperature=0.1)   # low temp for structured extraction
        self._system_prompt = supervisor_system_prompt()
        self.state = SupervisorState()

    # ── Public API ─────────────────────────────────────────────────────────────

    async def analyse(
        self,
        sales_message: str,
        customer_message: str,
        turn_number: int,
        max_turns: int,
    ) -> SupervisorState:
        """
        Analyse one full exchange (sales turn + customer response) and
        return an updated SupervisorState.
        """
        raw = await self._call_llm(sales_message, customer_message)
        parsed = self._parse_state(raw)

        # Merge parsed JSON into the running state
        self.state = self._merge_state(parsed, turn_number, max_turns)
        return self.state

    def force_complete(self, outcome: str = "not_converted") -> SupervisorState:
        self.state.conversation_complete = True
        self.state.sales_outcome = outcome
        return self.state

    # ── Helpers ────────────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(min=1, max=4))
    async def _call_llm(self, sales_msg: str, customer_msg: str) -> str:
        # Build a compact conversation snapshot for the supervisor
        exchange = (
            f"SALES AGENT: {sales_msg}\n\n"
            f"CUSTOMER AGENT: {customer_msg}\n\n"
            f"CURRENT STATE: {self.state.model_dump_json()}"
        )
        messages = [
            SystemMessage(content=self._system_prompt),
            HumanMessage(content=exchange),
        ]
        try:
            response = await self._llm.ainvoke(messages)
            return response.content.strip()
        except Exception as exc:
            logger.error("Supervisor LLM error: %s", exc)
            # Return minimal valid JSON so the conversation doesn't crash
            return json.dumps({
                "current_speaker": "sales_agent",
                "sales_stage": self.state.sales_stage.value,
                "customer_interest": self.state.customer_interest.value,
                "kyc_status": self.state.kyc_status,
                "kyc_data": self.state.kyc_data.model_dump(),
                "next_action": "continue_conversation",
                "conversation_complete": False,
                "objections_raised": self.state.objections_raised,
                "sales_outcome": None,
                "conversation_quality": self.state.conversation_quality,
                "reasoning": "Supervisor unavailable; continuing with existing state.",
            })

    def _parse_state(self, raw: str) -> dict:
        """Extract JSON from supervisor response, tolerating markdown code fences."""
        # Strip markdown fences if present
        clean = re.sub(r"```(?:json)?", "", raw).strip().rstrip("`").strip()
        try:
            return json.loads(clean)
        except json.JSONDecodeError:
            # Try to find any JSON object in the string
            match = re.search(r"\{.*\}", clean, re.DOTALL)
            if match:
                try:
                    return json.loads(match.group(0))
                except Exception:
                    pass
        logger.warning("Supervisor: could not parse JSON from response; using defaults.")
        return {}

    def _merge_state(self, parsed: dict, turn_number: int, max_turns: int) -> SupervisorState:
        """Merge parsed supervisor JSON into the running SupervisorState object."""
        s = self.state

        # --- Speaker ---
        raw_speaker = parsed.get("current_speaker", "sales_agent")
        try:
            s.current_speaker = AgentRole(raw_speaker)
        except ValueError:
            s.current_speaker = AgentRole.SALES

        # --- Sales stage ---
        raw_stage = parsed.get("sales_stage", s.sales_stage.value)
        try:
            s.sales_stage = SalesStage(raw_stage)
        except ValueError:
            pass

        # --- Customer interest ---
        raw_interest = parsed.get("customer_interest", s.customer_interest.value)
        try:
            s.customer_interest = CustomerInterest(raw_interest)
        except ValueError:
            pass

        # --- KYC ---
        s.kyc_status = parsed.get("kyc_status", s.kyc_status)
        raw_kyc = parsed.get("kyc_data", {})
        if raw_kyc:
            existing = s.kyc_data.model_dump()
            # Only overwrite a field if the new value is non-null
            for field, val in raw_kyc.items():
                if val is not None and field in existing:
                    existing[field] = val
            try:
                s.kyc_data = KYCData(**existing)
            except Exception:
                pass

        # --- Other fields ---
        s.next_action = parsed.get("next_action", s.next_action)
        s.objections_raised = parsed.get("objections_raised", s.objections_raised)
        s.conversation_quality = float(parsed.get("conversation_quality", s.conversation_quality))

        outcome = parsed.get("sales_outcome")
        if outcome:
            s.sales_outcome = outcome

        # Decide completion
        if parsed.get("conversation_complete", False):
            s.conversation_complete = True
        if turn_number >= max_turns:
            s.conversation_complete = True
            if not s.sales_outcome:
                s.sales_outcome = "follow_up"

        s.turn_number = turn_number
        return s
