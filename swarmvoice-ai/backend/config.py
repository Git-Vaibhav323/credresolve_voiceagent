"""
Central configuration loaded from environment variables.
All secrets live in .env – never hardcode them here.
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ── LLM ──────────────────────────────────────────────────────────────────
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    llm_provider: str = "openai"          # "openai" | "gemini"
    google_api_key: str = ""

    # ── Sarvam ───────────────────────────────────────────────────────────────
    sarvam_api_key: str = ""
    sarvam_tts_model: str = "bulbul:v1"
    sarvam_sales_voice: str = "arjun"
    sarvam_customer_voice: str = "anushka"
    sarvam_asr_model: str = "saaras:v2"

    # ── ElevenLabs fallback ──────────────────────────────────────────────────
    elevenlabs_api_key: str = ""
    elevenlabs_sales_voice_id: str = "pNInz6obpgDQGcFmaJgB"
    elevenlabs_customer_voice_id: str = "EXAVITQu4vr4xnSDxMaL"

    # ── MongoDB ───────────────────────────────────────────────────────────────
    mongodb_uri: str = ""
    mongodb_db: str = "swarmvoice"

    # ── App ───────────────────────────────────────────────────────────────────
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    max_conversation_turns: int = 20
    audio_cache_dir: str = "./audio_cache"
    log_level: str = "INFO"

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
    def tts_provider(self) -> str:
        """Auto-select TTS provider based on available keys."""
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
        if self.llm_provider == "openai":
            return bool(self.openai_api_key)
        if self.llm_provider == "gemini":
            return bool(self.google_api_key)
        return False


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
