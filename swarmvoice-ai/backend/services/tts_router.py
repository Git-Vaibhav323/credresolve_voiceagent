"""
FastAPI router for direct TTS and ASR access.
Mounted at /api/speech in main.py (added below).
Useful for testing voices from the frontend settings panel.
"""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from pydantic import BaseModel

from config import get_settings
from services.tts_service import TTSService
from services.asr_service import ASRService

router = APIRouter(prefix="/api/speech", tags=["speech"])
settings = get_settings()


class TTSRequest(BaseModel):
    text: str
    voice: str = "arjun"
    language_code: str = "hi-IN"


@router.post("/tts")
async def text_to_speech(body: TTSRequest):
    """Synthesise text and return audio file URL."""
    if not body.text.strip():
        raise HTTPException(400, "text cannot be empty")

    filename = f"tts_test_{uuid.uuid4().hex[:8]}.wav"
    tts = TTSService()
    try:
        await tts.synthesise(
            text=body.text,
            voice=body.voice,
            output_filename=filename,
            language_code=body.language_code,
        )
    except Exception as exc:
        raise HTTPException(500, f"TTS failed: {exc}")

    return {
        "audio_url": f"/audio/{filename}",
        "filename": filename,
        "provider": settings.tts_provider,
    }


@router.post("/asr")
async def speech_to_text(
    file: UploadFile = File(...),
    language_code: str = "hi-IN",
):
    """Transcribe uploaded audio file to text."""
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(400, "Audio file is empty")

    asr = ASRService()
    try:
        transcript = await asr.transcribe(audio=audio_bytes, language_code=language_code)
    except Exception as exc:
        raise HTTPException(500, f"ASR failed: {exc}")

    return {
        "transcript": transcript,
        "provider": settings.asr_provider,
        "language_code": language_code,
    }


@router.get("/providers")
async def get_providers():
    return {
        "tts": settings.tts_provider,
        "asr": settings.asr_provider,
        "sarvam_configured": bool(settings.sarvam_api_key),
        "elevenlabs_configured": bool(settings.elevenlabs_api_key),
        "voices": {
            "sarvam": {
                "male": ["arjun", "amol", "mithun"],
                "female": ["anushka", "diya", "meera"],
            },
            "elevenlabs": {
                "sales": settings.elevenlabs_sales_voice_id,
                "customer": settings.elevenlabs_customer_voice_id,
            },
        },
    }
