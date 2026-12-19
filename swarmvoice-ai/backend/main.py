"""
SwarmVoice AI – FastAPI entry point.

Run with:
    uvicorn main:app --reload --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import json
import logging
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from config import get_settings
from database import close_db, delete_session, get_messages, init_db, list_sessions, load_session
from logger import setup_logging
from models.schemas import (
    ConversationStatus,
    SessionStatusResponse,
    SimulationConfig,
    StartSimulationRequest,
    StartSimulationResponse,
    WSEvent,
    WSEventType,
)

setup_logging()
logger = logging.getLogger(__name__)
settings = get_settings()


# ── Lifespan ──────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("SwarmVoice AI starting up …")
    await init_db()
    # Import here to avoid circular imports during cold start
    from ws_manager import manager
    app.state.ws_manager = manager
    yield
    logger.info("SwarmVoice AI shutting down …")
    await close_db()


# ── App ───────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="SwarmVoice AI",
    description="Multi-agent autonomous voice sales & KYC bot",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve generated audio files (wav + mp3) with correct MIME types
audio_cache = settings.audio_cache_path
app.mount("/audio", StaticFiles(directory=str(audio_cache)), name="audio")

# Speech router (TTS / ASR direct access)
from services.tts_router import router as speech_router
app.include_router(speech_router)


# ── REST endpoints ────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    from services.tts_service import _gtts_available
    return {
        "status": "ok",
        "timestamp": datetime.utcnow().isoformat(),
        "llm_provider": settings.llm_provider,
        "llm_resolved": settings.resolved_llm_provider,
        "tts_provider": settings.tts_provider,
        "asr_provider": settings.asr_provider,
        "llm_available": settings.llm_available,
        "sarvam_configured": bool(settings.sarvam_api_key),
        "elevenlabs_configured": bool(settings.elevenlabs_api_key),
        "gtts_available": _gtts_available(),
    }


@app.get("/audio-test")
async def audio_test(text: str = "Namaste! Main Arjun hoon, SwarmBank ka sales representative."):
    """
    Quick smoke-test: synthesise a short phrase and return the audio URL.
    Open this in a browser or hit it from Swagger to verify TTS is working.
    """
    from services.tts_service import TTSService
    tts = TTSService()
    filename = await tts.synthesise(
        text=text,
        voice=settings.sarvam_sales_voice,
        output_filename="test_tts.mp3",
        language_code=settings.sarvam_language_code,
    )
    return {
        "audio_url": f"/audio/{filename}",
        "provider": settings.tts_provider,
        "text": text,
    }


@app.get("/config/defaults")
async def config_defaults():
    """Return available personas, products, voices, and languages."""
    personas_path = settings.data_dir / "personas.json"
    products_path = settings.data_dir / "products.json"
    with open(personas_path) as f:
        personas = json.load(f)
    with open(products_path) as f:
        products = json.load(f)

    return {
        "personas": [
            {"id": k, "label": v["label"], "description": v["description"]}
            for k, v in personas.items()
        ],
        "products": [
            {"id": k, "name": v["name"], "tagline": v["tagline"]}
            for k, v in products.items()
        ],
        "languages": ["english", "hindi", "hinglish"],
        "voices": {
            "sales":    ["aditya", "rahul", "rohan", "amit"],
            "customer": ["priya", "neha", "pooja", "simran", "ritu"],
        },
    }


@app.post("/simulation/start", response_model=StartSimulationResponse)
async def start_simulation(body: StartSimulationRequest):
    from conversation_manager import ConversationManager
    mgr = ConversationManager(body.config, app.state.ws_manager)
    session_id = await mgr.start()
    return StartSimulationResponse(
        session_id=session_id,
        status="started",
        message="Simulation started successfully.",
    )


@app.post("/simulation/{session_id}/pause")
async def pause_simulation(session_id: str):
    from conversation_manager import get_active_manager
    mgr = get_active_manager(session_id)
    if not mgr:
        raise HTTPException(404, "Session not found or already ended")
    await mgr.pause()
    return {"status": "paused"}


@app.post("/simulation/{session_id}/resume")
async def resume_simulation(session_id: str):
    from conversation_manager import get_active_manager
    mgr = get_active_manager(session_id)
    if not mgr:
        raise HTTPException(404, "Session not found or already ended")
    await mgr.resume()
    return {"status": "resumed"}


@app.post("/simulation/{session_id}/stop")
async def stop_simulation(session_id: str):
    from conversation_manager import get_active_manager
    mgr = get_active_manager(session_id)
    if not mgr:
        raise HTTPException(404, "Session not found or already ended")
    await mgr.stop()
    return {"status": "stopped"}


@app.get("/simulation/{session_id}/status", response_model=SessionStatusResponse)
async def get_session_status(session_id: str):
    from conversation_manager import get_active_manager
    mgr = get_active_manager(session_id)
    if not mgr:
        # Try loading from DB
        data = await load_session(session_id)
        if not data:
            raise HTTPException(404, "Session not found")
        return SessionStatusResponse(
            session_id=session_id,
            status=ConversationStatus(data.get("status", "completed")),
            supervisor_state=data.get("supervisor_state", {}),
            total_turns=data.get("total_turns", 0),
            duration_seconds=data.get("duration_seconds", 0),
            kyc_completion=data.get("kyc_completion", 0),
        )
    s = mgr.session
    return SessionStatusResponse(
        session_id=session_id,
        status=s.status,
        supervisor_state=s.supervisor_state,
        total_turns=s.total_turns,
        duration_seconds=s.duration_seconds,
        kyc_completion=s.supervisor_state.kyc_data.completion_pct,
    )


@app.get("/simulation/{session_id}/messages")
async def get_session_messages(session_id: str):
    messages = await get_messages(session_id)
    return {"session_id": session_id, "messages": messages}


@app.get("/simulation/{session_id}/report")
async def get_session_report(session_id: str):
    from conversation_manager import get_active_manager
    mgr = get_active_manager(session_id)
    if mgr:
        return mgr.generate_report()
    data = await load_session(session_id)
    if not data:
        raise HTTPException(404, "Session not found")
    return data.get("report", {})


@app.delete("/simulation/{session_id}")
async def delete_simulation(session_id: str):
    await delete_session(session_id)
    return {"deleted": session_id}


@app.get("/simulations")
async def list_simulations():
    sessions = await list_sessions()
    return {"sessions": sessions}


# ── WebSocket ─────────────────────────────────────────────────────────────────

@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    from ws_manager import manager

    await manager.connect(websocket, session_id)
    logger.info("WebSocket client connected: session=%s", session_id)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data: dict[str, Any] = json.loads(raw)
                event_type = data.get("type")

                if event_type == WSEventType.STOP:
                    from conversation_manager import get_active_manager
                    mgr = get_active_manager(session_id)
                    if mgr:
                        await mgr.stop()

                elif event_type == WSEventType.PAUSE:
                    from conversation_manager import get_active_manager
                    mgr = get_active_manager(session_id)
                    if mgr:
                        await mgr.pause()

                elif event_type == WSEventType.RESUME:
                    from conversation_manager import get_active_manager
                    mgr = get_active_manager(session_id)
                    if mgr:
                        await mgr.resume()

                elif event_type == WSEventType.INJECT_OBJECTION:
                    from conversation_manager import get_active_manager
                    mgr = get_active_manager(session_id)
                    if mgr:
                        await mgr.inject_objection(data.get("payload", {}).get("objection", ""))

                elif event_type == WSEventType.CHANGE_PERSONA:
                    from conversation_manager import get_active_manager
                    mgr = get_active_manager(session_id)
                    if mgr:
                        await mgr.change_persona(data.get("payload", {}).get("persona_id", ""))

            except (json.JSONDecodeError, KeyError) as exc:
                logger.warning("Invalid WS message: %s", exc)

    except WebSocketDisconnect:
        manager.disconnect(websocket, session_id)
        logger.info("WebSocket client disconnected: session=%s", session_id)
