"""
ASR Service
-----------
Converts audio bytes → transcript text.

Priority order:
  1. Sarvam Saaras  – if SARVAM_API_KEY is set
  2. No-op fallback – returns empty string with a warning

The optional full speech-loop (play audio → record → transcribe) is wired
in audio_pipeline.py and is NOT required for the core demo.  The agents
communicate via direct text handoff internally; this service is called when
the demo explicitly exercises the speech-to-text pipeline.
"""

from __future__ import annotations

import base64
import io
import logging
from pathlib import Path
from typing import Optional, Union

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class ASRService:
    """Unified ASR facade."""

    def __init__(self) -> None:
        self._provider = settings.asr_provider

    async def transcribe(
        self,
        audio: Union[bytes, Path],
        language_code: str = "hi-IN",
    ) -> str:
        """
        Transcribe audio to text.

        Parameters
        ----------
        audio         : raw audio bytes OR a Path to an audio file
        language_code : BCP-47 language hint (e.g. 'hi-IN', 'en-IN')

        Returns
        -------
        Transcribed text string (empty string on failure).
        """
        if isinstance(audio, Path):
            audio = audio.read_bytes()

        if not audio:
            return ""

        if self._provider == "sarvam":
            return await self._sarvam_asr(audio, language_code)

        logger.warning("No ASR provider configured – returning empty transcript.")
        return ""

    # ── Sarvam Saaras ─────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def _sarvam_asr(self, audio_bytes: bytes, language_code: str) -> str:
        """
        Call Sarvam AI Saaras ASR API.

        Endpoint: POST https://api.sarvam.ai/speech-to-text
        Docs: https://docs.sarvam.ai/api-reference-docs/speech-to-text
        """
        # Sarvam expects multipart/form-data with the audio file
        files = {
            "file": ("audio.wav", io.BytesIO(audio_bytes), "audio/wav"),
        }
        data = {
            "model": settings.sarvam_asr_model,
            "language_code": language_code,
            "with_timestamps": "false",
            "with_disfluencies": "false",
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://api.sarvam.ai/speech-to-text",
                data=data,
                files=files,
                headers={"api-subscription-key": settings.sarvam_api_key},
            )

        if response.status_code != 200:
            logger.error(
                "Sarvam ASR error %d: %s", response.status_code, response.text[:200]
            )
            raise RuntimeError(f"Sarvam ASR HTTP {response.status_code}")

        result = response.json()
        transcript = result.get("transcript", "")
        logger.debug("Sarvam ASR transcript: %.80s", transcript)
        return transcript.strip()
