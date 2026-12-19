"""
Database layer.  Tries MongoDB first; falls back to an in-memory dict store
so the app always starts even without a MongoDB URI configured.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Any, Optional

from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# ── In-memory fallback ────────────────────────────────────────────────────────
_sessions: dict[str, dict] = {}
_messages: list[dict] = []

# ── MongoDB client (optional) ─────────────────────────────────────────────────
_mongo_client = None
_mongo_db = None


async def init_db() -> None:
    global _mongo_client, _mongo_db
    if not settings.mongodb_uri:
        logger.info("No MONGODB_URI set – using in-memory storage.")
        return
    try:
        from motor.motor_asyncio import AsyncIOMotorClient  # type: ignore
        _mongo_client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=3000)
        await _mongo_client.server_info()
        _mongo_db = _mongo_client[settings.mongodb_db]
        logger.info("MongoDB connected: %s / %s", settings.mongodb_uri, settings.mongodb_db)
    except Exception as exc:
        logger.warning("MongoDB unavailable (%s) – falling back to in-memory store.", exc)
        _mongo_client = None
        _mongo_db = None


async def close_db() -> None:
    if _mongo_client:
        _mongo_client.close()


# ── Session helpers ───────────────────────────────────────────────────────────

async def save_session(session_id: str, data: dict) -> None:
    data["_updated"] = datetime.utcnow().isoformat()
    if _mongo_db is not None:
        await _mongo_db.sessions.replace_one(
            {"session_id": session_id}, data, upsert=True
        )
    else:
        _sessions[session_id] = data


async def load_session(session_id: str) -> Optional[dict]:
    if _mongo_db is not None:
        doc = await _mongo_db.sessions.find_one({"session_id": session_id})
        if doc:
            doc.pop("_id", None)
        return doc
    return _sessions.get(session_id)


async def list_sessions() -> list[dict]:
    if _mongo_db is not None:
        cursor = _mongo_db.sessions.find({}, {"_id": 0})
        return await cursor.to_list(length=100)
    return list(_sessions.values())


# ── Message helpers ───────────────────────────────────────────────────────────

async def save_message(message: dict) -> None:
    if _mongo_db is not None:
        await _mongo_db.messages.insert_one(message)
    else:
        _messages.append(message)


async def get_messages(session_id: str) -> list[dict]:
    if _mongo_db is not None:
        cursor = _mongo_db.messages.find(
            {"session_id": session_id}, {"_id": 0}
        ).sort("turn_number", 1)
        return await cursor.to_list(length=500)
    return [m for m in _messages if m.get("session_id") == session_id]


async def delete_session(session_id: str) -> bool:
    if _mongo_db is not None:
        await _mongo_db.sessions.delete_one({"session_id": session_id})
        await _mongo_db.messages.delete_many({"session_id": session_id})
    else:
        _sessions.pop(session_id, None)
        global _messages
        _messages = [m for m in _messages if m.get("session_id") != session_id]
    return True
