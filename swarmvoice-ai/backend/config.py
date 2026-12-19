"""
Central configuration loaded from environment variables.
All secrets live in .env – never hardcode them here.

Provider priority (auto-detected from which keys are set):
  LLM  : groq  → gemini  → openai  → mock
  TTS  : sarvam → elevenlabs → silent-wav
  ASR  : sarvam → none
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ── LLM provider selection ────────────────────────────────────────────────
    # Set to "groq" | "gemini" | "openai" | "auto"
    # "auto" picks the first provider that has a key configured.
    llm_provider: str = "auto"

    # Groq  (free tier: 14,400 req/day, 30 RPM – best for demos)
    # Get key: https://console.groq.com/keys
    groq_api_key: str = ""
    groq_model: str = "llama-3.1-8b-instant"   # fastest free model

    # Google Gemini Flash-Lite  (free: 500 RPD, 15 RPM)
    # Get key: https://aistudio.google.com/apikey
    google_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash-lite"

    # OpenAI  (paid, but included for completeness)
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    # ── Sarvam AI  (₹100 free credits on signup – covers TTS + ASR) ──────────
    # Get key: https://dashboard.sarvam.ai/
    sarvam_api_key: str = ""
    sarvam_tts_model: str = "bulbul:v1"
    sarvam_sales_voice: str = "arjun"
    sarvam_customer_voice: str = "anushka"
    sarvam_asr_model: str = "saaras:v2"
    # Language code sent to Sarvam APIs
    sarvam_language_code: str = "hi-IN"

    # ── ElevenLabs (optional TTS fallback) ────────────────────────────────────
    elevenlabs_api_key: str = ""
    elevenlabs_sales_voice_id: str = "pNInz6obpgDQGcFmaJgB"
    elevenlabs_customer_voice_id: str = "EXAVITQu4vr4xnSDxMaL"

    # ── MongoDB (optional – in-memory used if blank) ──────────────────────────
    mongodb_uri: str = ""
    mongodb_db: str = "swarmvoice"

    # ── App ───────────────────────────────────────────────────────────────────
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    max_conversation_turns: int = 20
    audio_cache_dir: str = "./audio_cache"
    log_level: str = "INFO"

    # Delay (seconds) added between agent turns to stay inside free-tier RPM.
    # Groq free: 30 RPM → at least 2 s between calls is safe.
    turn_delay_seconds: float = 2.0

    # ── Derived helpers ───────────────────────────────────────────────────────

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    @property
    def audio_cache_path(self) -> Path:
        p = Path(self.audio_cache_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def data_dir(self) -> Path:
        return Path(__file__).parent / "data"

    @property
    def resolved_llm_provider(self) -> str:
        """Return the first provider that has a key, or 'mock'."""
        if self.llm_provider != "auto":
            return self.llm_provider
        if self.groq_api_key:
            return "groq"
        if self.google_api_key:
            return "gemini"
        if self.openai_api_key:
            return "openai"
        return "mock"

    @property
    def tts_provider(self) -> str:
        if self.sarvam_api_key:
            return "sarvam"
        if self.elevenlabs_api_key:
            return "elevenlabs"
        return "none"

    @property
    def asr_provider(self) -> str:
        if self.sarvam_api_key:
            return "sarvam"
        return "none"

    @property
    def llm_available(self) -> bool:
        return self.resolved_llm_provider != "mock"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
