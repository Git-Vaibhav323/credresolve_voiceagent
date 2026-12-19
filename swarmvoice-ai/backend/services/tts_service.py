"""
TTS Service
-----------
Priority order:
  1. Sarvam Bulbul  – if SARVAM_API_KEY is set
  2. ElevenLabs     – if ELEVENLABS_API_KEY is set
  3. Silent fallback – writes an empty WAV placeholder so the rest of the
     pipeline never crashes; the frontend gracefully skips audio playback.

All providers write a .wav file to the audio_cache directory and return the
relative filename (e.g. "session123_sales_agent_1.wav").
"""

from __future__ import annotations

import base64
import io
import logging
import struct
import wave
from pathlib import Path
from typing import Optional

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class TTSService:
    """
    Unified TTS facade.  Instantiate once per request or share as a singleton.
    """

    def __init__(self) -> None:
        self._provider = settings.tts_provider
        self._cache_dir = settings.audio_cache_path

    async def synthesise(
        self,
        text: str,
        voice: str,
        output_filename: str,
        language_code: str = "hi-IN",
    ) -> Path:
        """
        Convert text to speech and save as a WAV file.

        Parameters
        ----------
        text            : text to synthesise
        voice           : voice ID / name (provider-specific)
        output_filename : filename inside audio_cache_dir (e.g. 'abc_sales_1.wav')
        language_code   : BCP-47 language code for Sarvam

        Returns
        -------
        Path to the saved audio file.
        """
        output_path = self._cache_dir / output_filename

        if self._provider == "sarvam":
            await self._sarvam_tts(text, voice, output_path, language_code)
        elif self._provider == "elevenlabs":
            await self._elevenlabs_tts(text, voice, output_path)
        else:
            logger.warning("No TTS provider configured – writing silent WAV placeholder.")
            self._write_silent_wav(output_path)

        return output_path

    # ── Sarvam Bulbul ─────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def _sarvam_tts(
        self,
        text: str,
        voice: str,
        output_path: Path,
        language_code: str,
    ) -> None:
        """
        Call Sarvam AI Bulbul TTS API.

        Endpoint: POST https://api.sarvam.ai/text-to-speech
        Docs: https://docs.sarvam.ai/api-reference-docs/text-to-speech
        """
        # Map simple voice names to Sarvam speaker IDs
        speaker_map = {
            "arjun": "arjun",
            "amol":  "amol",
            "mithun": "mithun",
            "anushka": "anushka",
            "diya":  "diya",
            "meera": "meera",
        }
        speaker = speaker_map.get(voice.lower(), voice)

        payload = {
            "inputs": [text],
            "target_language_code": language_code,
            "speaker": speaker,
            "pitch": 0,
            "pace": 1.0,
            "loudness": 1.5,
            "speech_sample_rate": 22050,
            "enable_preprocessing": True,
            "model": settings.sarvam_tts_model,
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://api.sarvam.ai/text-to-speech",
                json=payload,
                headers={
                    "api-subscription-key": settings.sarvam_api_key,
                    "Content-Type": "application/json",
                },
            )

        if response.status_code != 200:
            logger.error(
                "Sarvam TTS error %d: %s", response.status_code, response.text[:200]
            )
            raise RuntimeError(f"Sarvam TTS HTTP {response.status_code}")

        data = response.json()
        # Sarvam returns a list of base64-encoded audio strings
        audios = data.get("audios", [])
        if not audios:
            raise RuntimeError("Sarvam TTS returned no audio data")

        audio_bytes = base64.b64decode(audios[0])
        output_path.write_bytes(audio_bytes)
        logger.debug("Sarvam TTS saved: %s (%d bytes)", output_path.name, len(audio_bytes))

    # ── ElevenLabs ────────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def _elevenlabs_tts(self, text: str, voice: str, output_path: Path) -> None:
        """
        Call ElevenLabs TTS API (v1 streaming).

        voice parameter is treated as a voice_id.
        """
        # Map friendly names to default ElevenLabs voice IDs
        voice_id_map = {
            "arjun":    settings.elevenlabs_sales_voice_id,
            "anushka":  settings.elevenlabs_customer_voice_id,
        }
        voice_id = voice_id_map.get(voice.lower(), voice)

        url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
        payload = {
            "text": text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": {
                "stability": 0.5,
                "similarity_boost": 0.75,
            },
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                url,
                json=payload,
                headers={
                    "xi-api-key": settings.elevenlabs_api_key,
                    "Accept": "audio/mpeg",
                    "Content-Type": "application/json",
                },
            )

        if response.status_code != 200:
            logger.error(
                "ElevenLabs TTS error %d: %s", response.status_code, response.text[:200]
            )
            raise RuntimeError(f"ElevenLabs TTS HTTP {response.status_code}")

        # ElevenLabs returns raw MP3 bytes; save as .mp3 (rename extension)
        mp3_path = output_path.with_suffix(".mp3")
        mp3_path.write_bytes(response.content)
        logger.debug("ElevenLabs TTS saved: %s (%d bytes)", mp3_path.name, len(response.content))

        # Rename so the caller's filename is consistent
        if output_path != mp3_path:
            mp3_path.rename(output_path)

    # ── Silent WAV fallback ───────────────────────────────────────────────────

    @staticmethod
    def _write_silent_wav(output_path: Path, duration_seconds: float = 1.0) -> None:
        """Write a minimal valid silent WAV so downstream code never gets None."""
        sample_rate = 22050
        n_frames = int(sample_rate * duration_seconds)
        with wave.open(str(output_path), "w") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)          # 16-bit
            wf.setframerate(sample_rate)
            wf.writeframes(b"\x00\x00" * n_frames)
        logger.debug("Silent WAV placeholder written: %s", output_path.name)
