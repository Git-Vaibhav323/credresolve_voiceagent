"""
WebSocket connection manager.
Broadcasts events to all clients subscribed to a session.
"""

from __future__ import annotations

import json
import logging
from collections import defaultdict
from datetime import datetime
from typing import Any

from fastapi import WebSocket
from models.schemas import WSEvent, WSEventType

logger = logging.getLogger(__name__)


class ConnectionManager:
    def __init__(self) -> None:
        # session_id -> list of WebSocket connections
        self._connections: dict[str, list[WebSocket]] = defaultdict(list)

    async def connect(self, ws: WebSocket, session_id: str) -> None:
        await ws.accept()
        self._connections[session_id].append(ws)

    def disconnect(self, ws: WebSocket, session_id: str) -> None:
        conns = self._connections.get(session_id, [])
        if ws in conns:
            conns.remove(ws)

    async def broadcast(self, session_id: str, event_type: WSEventType, payload: dict[str, Any]) -> None:
        """Send an event to every client watching this session."""
        message = json.dumps({
            "type": event_type.value,
            "session_id": session_id,
            "payload": payload,
            "timestamp": datetime.utcnow().isoformat(),
        })
        dead: list[WebSocket] = []
        for ws in list(self._connections.get(session_id, [])):
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws, session_id)

    async def send_agent_activity(self, session_id: str, agent: str, activity: str, text: str = "") -> None:
        await self.broadcast(session_id, WSEventType.AGENT_ACTIVITY, {
            "agent": agent,
            "activity": activity,
            "text": text,
        })

    async def send_new_message(self, session_id: str, message: dict) -> None:
        await self.broadcast(session_id, WSEventType.NEW_MESSAGE, message)

    async def send_supervisor_update(self, session_id: str, state: dict) -> None:
        await self.broadcast(session_id, WSEventType.SUPERVISOR_UPDATE, state)

    async def send_kyc_update(self, session_id: str, kyc: dict) -> None:
        await self.broadcast(session_id, WSEventType.KYC_UPDATE, kyc)

    async def send_analytics(self, session_id: str, analytics: dict) -> None:
        await self.broadcast(session_id, WSEventType.ANALYTICS_UPDATE, analytics)

    async def send_error(self, session_id: str, error: str) -> None:
        await self.broadcast(session_id, WSEventType.ERROR, {"error": error})

    async def send_conversation_ended(self, session_id: str, report: dict) -> None:
        await self.broadcast(session_id, WSEventType.CONVERSATION_ENDED, report)


# Singleton
manager = ConnectionManager()
