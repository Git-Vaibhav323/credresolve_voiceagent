"""
Pydantic models shared across the application.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Optional
from uuid import uuid4

from pydantic import BaseModel, Field


# ── Enums ─────────────────────────────────────────────────────────────────────

class AgentRole(str, Enum):
    SALES = "sales_agent"
    CUSTOMER = "customer_agent"
    SUPERVISOR = "supervisor"
    SYSTEM = "system"


class ConversationStatus(str, Enum):
    IDLE = "idle"
    RUNNING = "running"
    PAUSED = "paused"
    COMPLETED = "completed"
    ERROR = "error"


class SalesStage(str, Enum):
    GREETING = "greeting"
    DISCOVERY = "discovery"
    PITCH = "pitch"
    OBJECTION_HANDLING = "objection_handling"
    KYC_CONSENT = "kyc_consent"
    KYC_COLLECTION = "kyc_collection"
    SUMMARY = "summary"
    CLOSING = "closing"


class CustomerInterest(str, Enum):
    VERY_HIGH = "very_high"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    VERY_LOW = "very_low"


class AgentActivity(str, Enum):
    IDLE = "idle"
    THINKING = "thinking"
    SPEAKING = "speaking"
    LISTENING = "listening"
    PROCESSING_ASR = "processing_asr"
    GENERATING_TTS = "generating_tts"


class Language(str, Enum):
    ENGLISH = "english"
    HINDI = "hindi"
    HINGLISH = "hinglish"


class ProductCategory(str, Enum):
    PERSONAL_LOAN = "personal_loan"
    CREDIT_CARD = "credit_card"
    SAVINGS_ACCOUNT = "savings_account"


# ── KYC ───────────────────────────────────────────────────────────────────────

class KYCField(BaseModel):
    field_name: str
    label: str
    value: Optional[str] = None
    collected: bool = False
    confirmed: bool = False


class KYCData(BaseModel):
    full_name: Optional[str] = None
    date_of_birth: Optional[str] = None
    contact_number: Optional[str] = None
    email: Optional[str] = None
    employment_type: Optional[str] = None
    monthly_income: Optional[str] = None
    address: Optional[str] = None
    preferred_contact: Optional[str] = None

    def to_field_list(self) -> list[KYCField]:
        mapping = {
            "full_name": "Full Name",
            "date_of_birth": "Date of Birth",
            "contact_number": "Contact Number",
            "email": "Email Address",
            "employment_type": "Employment Type",
            "monthly_income": "Monthly Income",
            "address": "Residential Address",
            "preferred_contact": "Preferred Contact Method",
        }
        fields = []
        for key, label in mapping.items():
            val = getattr(self, key)
            fields.append(KYCField(
                field_name=key,
                label=label,
                value=val,
                collected=val is not None,
                confirmed=val is not None,
            ))
        return fields

    @property
    def completion_pct(self) -> float:
        total = 8
        filled = sum(1 for f in [
            self.full_name, self.date_of_birth, self.contact_number,
            self.email, self.employment_type, self.monthly_income,
            self.address, self.preferred_contact
        ] if f is not None)
        return round((filled / total) * 100, 1)


# ── Conversation Messages ─────────────────────────────────────────────────────

class ConversationMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid4()))
    session_id: str
    agent: AgentRole
    text: str
    audio_filename: Optional[str] = None   # relative path under audio_cache/
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    turn_number: int = 0
    duration_seconds: Optional[float] = None
    metadata: dict[str, Any] = Field(default_factory=dict)


# ── Supervisor State ──────────────────────────────────────────────────────────

class SupervisorState(BaseModel):
    current_speaker: AgentRole = AgentRole.SALES
    sales_stage: SalesStage = SalesStage.GREETING
    customer_interest: CustomerInterest = CustomerInterest.MEDIUM
    kyc_status: str = "not_started"       # not_started | in_progress | complete
    kyc_data: KYCData = Field(default_factory=KYCData)
    next_action: str = "greet_customer"
    conversation_complete: bool = False
    objections_raised: int = 0
    turn_number: int = 0
    sales_outcome: Optional[str] = None   # converted | not_converted | follow_up
    conversation_quality: float = 0.0     # 0–100


# ── Session ───────────────────────────────────────────────────────────────────

class SimulationConfig(BaseModel):
    persona_id: str = "hesitant"
    product_category: ProductCategory = ProductCategory.PERSONAL_LOAN
    language: Language = Language.HINGLISH
    complexity: str = "medium"            # simple | medium | complex
    max_turns: int = 20
    sales_voice: str = "arjun"
    customer_voice: str = "anushka"


class ConversationSession(BaseModel):
    session_id: str = Field(default_factory=lambda: str(uuid4()))
    config: SimulationConfig = Field(default_factory=SimulationConfig)
    status: ConversationStatus = ConversationStatus.IDLE
    supervisor_state: SupervisorState = Field(default_factory=SupervisorState)
    messages: list[ConversationMessage] = Field(default_factory=list)
    started_at: Optional[datetime] = None
    ended_at: Optional[datetime] = None

    # Agent activity display
    sales_agent_activity: AgentActivity = AgentActivity.IDLE
    customer_agent_activity: AgentActivity = AgentActivity.IDLE

    # Analytics
    total_turns: int = 0
    duration_seconds: float = 0.0
    avg_response_time: float = 0.0
    conversation_quality: float = 0.0


# ── API request / response models ────────────────────────────────────────────

class StartSimulationRequest(BaseModel):
    config: SimulationConfig


class StartSimulationResponse(BaseModel):
    session_id: str
    status: str
    message: str


class SessionStatusResponse(BaseModel):
    session_id: str
    status: ConversationStatus
    supervisor_state: SupervisorState
    total_turns: int
    duration_seconds: float
    kyc_completion: float


# ── WebSocket events ──────────────────────────────────────────────────────────

class WSEventType(str, Enum):
    # Server → Client
    SESSION_STARTED = "session_started"
    AGENT_ACTIVITY = "agent_activity"
    NEW_MESSAGE = "new_message"
    SUPERVISOR_UPDATE = "supervisor_update"
    KYC_UPDATE = "kyc_update"
    ANALYTICS_UPDATE = "analytics_update"
    CONVERSATION_ENDED = "conversation_ended"
    ERROR = "error"
    # Client → Server
    PAUSE = "pause"
    RESUME = "resume"
    STOP = "stop"
    INJECT_OBJECTION = "inject_objection"
    CHANGE_PERSONA = "change_persona"


class WSEvent(BaseModel):
    type: WSEventType
    session_id: str
    payload: dict[str, Any] = Field(default_factory=dict)
    timestamp: datetime = Field(default_factory=datetime.utcnow)
