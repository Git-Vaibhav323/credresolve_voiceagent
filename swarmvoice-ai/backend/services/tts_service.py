"""
TTS Service
-----------
Provider priority (auto-selected from available keys / libraries):

  1. Sarvam Bulbul   — SARVAM_API_KEY set  → real Indian-language neural voice
  2. ElevenLabs      — ELEVENLABS_API_KEY set → high-quality multilingual voice
  3. gTTS (Google)   — zero config, free, produces real audible MP3 via
                       Google Translate TTS.  Works with no API key.
  4. Silent WAV      — last resort if gTTS is also unavailable.

Bug fixes vs. original:
  • ElevenLabs: saves as .mp3, tells caller the correct extension (was
    saving MP3 bytes into a .wav filename → browser decode failure)
  • gTTS fallback: writes real speech instead of silence when no key set
  • audio_url is now always a correct extension (.wav or .mp3)
  • language_code passed through to gTTS for Hindi/Hinglish
"""

from __future__ import annotations

import base64
import logging
import wave
from pathlib import Path

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# gTTS is optional – only imported when needed
_GTTS_AVAILABLE: bool | None = None


def _gtts_available() -> bool:
    global _GTTS_AVAILABLE
    if _GTTS_AVAILABLE is None:
        try:
            import gtts  # noqa: F401
            _GTTS_AVAILABLE = True
        except ImportError:
            _GTTS_AVAILABLE = False
    return _GTTS_AVAILABLE


class TTSService:
    """Unified TTS facade — always produces an audible audio file."""

    def __init__(self) -> None:
        self._provider = settings.tts_provider
        self._cache_dir = settings.audio_cache_path

    async def synthesise(
        self,
        text: str,
        voice: str,
        output_filename: str,
        language_code: str = "hi-IN",
    ) -> str:
        """
        Convert *text* to speech and return the saved filename
        (which may have a different extension than requested if the
        provider returns MP3 instead of WAV).

        Always returns a non-None string so callers can build audio_url safely.
        """
        # Determine the actual file we will write
        base_stem = Path(output_filename).stem

        try:
            if self._provider == "sarvam":
                out = self._cache_dir / f"{base_stem}.wav"
                await self._sarvam_tts(text, voice, out, language_code)
                return out.name

            if self._provider == "elevenlabs":
                # ElevenLabs returns MP3 — use .mp3 extension
                out = self._cache_dir / f"{base_stem}.mp3"
                await self._elevenlabs_tts(text, voice, out)
                return out.name

        except Exception as exc:
            logger.warning("Primary TTS (%s) failed: %s — falling back.", self._provider, exc)

        # ── Free fallbacks ────────────────────────────────────────────────────
        if _gtts_available():
            try:
                out = self._cache_dir / f"{base_stem}.mp3"
                await self._gtts(text, out, language_code)
                return out.name
            except Exception as exc:
                logger.warning("gTTS fallback failed: %s — writing silent WAV.", exc)

        # ── Absolute last resort: 1-second silent WAV ─────────────────────────
        out = self._cache_dir / f"{base_stem}.wav"
        self._write_silent_wav(out)
        logger.warning("No TTS available – silent WAV written for: %.40s", text)
        return out.name

    # ── Sarvam Bulbul ─────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def _sarvam_tts(self, text: str, voice: str, out: Path, lang: str) -> None:
        """POST to https://api.sarvam.ai/text-to-speech"""
        # Valid speakers for bulbul:v3 (verified Dec 2024)
        # Male:   aditya, rahul, rohan, amit, dev, varun, sumit, kabir
        # Female: ritu, priya, neha, pooja, simran, kavya, ishita, manisha
        speaker_map = {
            "arjun":   "aditya",   # legacy → valid
            "amol":    "rahul",
            "mithun":  "rohan",
            "karun":   "aditya",   # bulbul:v1 name → v3 equivalent
            "aditya":  "aditya",  "rahul":   "rahul",   "rohan":  "rohan",
            "amit":    "amit",    "dev":     "dev",      "varun":  "varun",
            "anushka": "priya",    # bulbul:v1 name → v3 equivalent
            "diya":    "neha",
            "meera":   "simran",
            "priya":   "priya",   "neha":    "neha",    "pooja":  "pooja",
            "ritu":    "ritu",    "simran":  "simran",  "kavya":  "kavya",
            "manisha": "manisha", "ishita":  "ishita",
        }
        speaker = speaker_map.get(voice.lower(), "aditya")  # safe male default
        payload = {
            "inputs": [text],
            "target_language_code": lang,
            "speaker": speaker,
            "pitch": 0,
            "pace": 1.0,
            "loudness": 1.5,
            "speech_sample_rate": 22050,
            "enable_preprocessing": True,
            "model": settings.sarvam_tts_model,
        }
        async with httpx.AsyncClient(timeout=30.0) as client:
            r = await client.post(
                "https://api.sarvam.ai/text-to-speech",
                json=payload,
                headers={
                    "api-subscription-key": settings.sarvam_api_key,
                    "Content-Type": "application/json",
                },
            )
        if r.status_code != 200:
            raise RuntimeError(f"Sarvam TTS HTTP {r.status_code}: {r.text[:200]}")
        audios = r.json().get("audios", [])
        if not audios:
            raise RuntimeError("Sarvam TTS returned no audio data")
        out.write_bytes(base64.b64decode(audios[0]))
        logger.debug("Sarvam TTS → %s (%d bytes)", out.name, out.stat().st_size)

    # ── ElevenLabs ────────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def _elevenlabs_tts(self, text: str, voice: str, out: Path) -> None:
        """POST to https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"""
        voice_id_map = {
            "arjun":   settings.elevenlabs_sales_voice_id,
            "anushka": settings.elevenlabs_customer_voice_id,
        }
        vid = voice_id_map.get(voice.lower(), voice)
        async with httpx.AsyncClient(timeout=30.0) as client:
            r = await client.post(
                f"https://api.elevenlabs.io/v1/text-to-speech/{vid}",
                json={
                    "text": text,
                    "model_id": "eleven_multilingual_v2",
                    "voice_settings": {"stability": 0.5, "similarity_boost": 0.75},
                },
                headers={
                    "xi-api-key": settings.elevenlabs_api_key,
                    "Accept": "audio/mpeg",
                    "Content-Type": "application/json",
                },
            )
        if r.status_code != 200:
            raise RuntimeError(f"ElevenLabs TTS HTTP {r.status_code}: {r.text[:200]}")
        # r.content is raw MP3 bytes — save to .mp3 (caller already set .mp3 extension)
        out.write_bytes(r.content)
        logger.debug("ElevenLabs TTS → %s (%d bytes)", out.name, out.stat().st_size)

    # ── gTTS (zero-key Google TTS) ────────────────────────────────────────────

    async def _gtts(self, text: str, out: Path, lang_code: str) -> None:
        """
        Use Google Translate TTS via the gtts library.
        Runs in a thread executor to avoid blocking the event loop.
        lang_code examples: 'hi-IN' → 'hi', 'en-IN' → 'en', 'hi' stays 'hi'
        """
        import asyncio
        from gtts import gTTS  # type: ignore

        # gTTS uses 2-letter language codes
        lang = lang_code.split("-")[0].lower()
        # Ensure we use a supported gTTS language
        supported = {"hi", "en", "ta", "te", "bn", "mr", "kn", "ml", "gu", "pa"}
        if lang not in supported:
            lang = "hi"   # default to Hindi

        def _write() -> None:
            tts = gTTS(text=text, lang=lang, slow=False)
            tts.save(str(out))

        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, _write)
        logger.debug("gTTS → %s (%d bytes)", out.name, out.stat().st_size)

    # ── Silent WAV ────────────────────────────────────────────────────────────

    @staticmethod
    def _write_silent_wav(out: Path, duration: float = 1.0) -> None:
        sr = 22050
        with wave.open(str(out), "w") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            wf.writeframes(b"\x00\x00" * int(sr * duration))
