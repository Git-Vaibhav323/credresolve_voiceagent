"""
LLM client factory.

Provider resolution order  (all 100 % free-tier capable):
  1. Groq         – llama-3.1-8b-instant  (14,400 req/day, 30 RPM)
  2. Google Gemini – gemini-2.0-flash-lite  (500 RPD, 15 RPM)
  3. OpenAI       – gpt-4o-mini           (paid, included for completeness)
  4. MockLLM      – deterministic Hinglish dialogue (zero credentials)

Rate-limit handling
  Every real provider is wrapped with tenacity retry that back-offs on 429s.
  The ConversationManager also inserts a configurable turn_delay_seconds pause
  between turns to stay well within free-tier RPM limits.
"""

from __future__ import annotations

import logging
from typing import Any

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage, SystemMessage

from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


# ── Public factory ─────────────────────────────────────────────────────────────

def get_llm(temperature: float = 0.7) -> BaseChatModel:
    """Return a configured LangChain chat model based on resolved provider."""
    provider = settings.resolved_llm_provider
    logger.info("LLM provider resolved: %s", provider)

    if provider == "groq":
        return _groq_llm(temperature)
    if provider == "gemini":
        return _gemini_llm(temperature)
    if provider == "openai":
        # If the OpenAI key starts with sk-or- it is an OpenRouter key —
        # route through OpenRouter's OpenAI-compatible endpoint
        if settings.openai_api_key.startswith("sk-or-"):
            return _openrouter_llm(temperature)
        return _openai_llm(temperature)

    logger.warning(
        "No LLM API key found – using MockLLM. "
        "Add GROQ_API_KEY to backend/.env for real responses."
    )
    return MockLLM(temperature=temperature)


# ── Provider constructors ──────────────────────────────────────────────────────

def _groq_llm(temperature: float) -> BaseChatModel:
    """
    Groq Cloud – fastest free inference.
    Free tier: 30 RPM, 14,400 RPD on llama-3.1-8b-instant.
    Get key: https://console.groq.com/keys
    """
    try:
        from langchain_groq import ChatGroq  # type: ignore
        return ChatGroq(
            model=settings.groq_model,
            groq_api_key=settings.groq_api_key,
            temperature=temperature,
            max_tokens=512,
            # Groq returns 429 on rate-limit; langchain_groq propagates it
            # so our tenacity retry in each agent handles it automatically.
        )
    except ImportError:
        logger.error(
            "langchain-groq not installed. Run: pip install langchain-groq"
        )
        raise


def _gemini_llm(temperature: float) -> BaseChatModel:
    """
    Google Gemini Flash-Lite – generous free tier (500 RPD, 15 RPM).
    Get key: https://aistudio.google.com/apikey
    """
    try:
        from langchain_google_genai import ChatGoogleGenerativeAI  # type: ignore
        return ChatGoogleGenerativeAI(
            model=settings.gemini_model,
            google_api_key=settings.google_api_key,
            temperature=temperature,
            max_output_tokens=512,
        )
    except ImportError:
        logger.error(
            "langchain-google-genai not installed. "
            "Run: pip install langchain-google-genai"
        )
        raise


def _openai_llm(temperature: float) -> BaseChatModel:
    """OpenAI GPT-4o-mini (paid, ~$0.15 / 1M input tokens)."""
    from langchain_openai import ChatOpenAI  # type: ignore
    return ChatOpenAI(
        model=settings.openai_model,
        api_key=settings.openai_api_key,
        temperature=temperature,
        max_tokens=512,
    )


def _openrouter_llm(temperature: float) -> BaseChatModel:
    """
    OpenRouter – OpenAI-compatible endpoint for 100+ models.
    Free models include qwen/qwen3.8-27b, google/gemma-3-27b-it etc.
    Key starts with sk-or-  (get at https://openrouter.ai/keys)
    """
    from langchain_openai import ChatOpenAI  # type: ignore
    return ChatOpenAI(
        model=settings.openai_model,          # e.g. "qwen/qwen3.8-27b"
        api_key=settings.openai_api_key,      # the sk-or- key
        base_url="https://openrouter.ai/api/v1",
        temperature=temperature,
        max_tokens=512,
        default_headers={
            "HTTP-Referer": "http://localhost:5173",
            "X-Title": "SwarmVoice AI",
        },
    )


# ── MockLLM ────────────────────────────────────────────────────────────────────
# Realistic Hinglish dialogue so the full dashboard workflow is demonstrable
# without any API credentials.  Responses cycle deterministically so every
# demo run looks the same – useful for hackathon presentations.

_SALES_MOCK: list[str] = [
    "Namaste! Main Arjun hoon, SwarmBank ka virtual sales representative. "
    "Main aapko hamare QuickCash Personal Loan ke baare mein batana chahta hoon. "
    "Kya aap abhi kisi financial product ki talash mein hain?",

    "Bilkul samajh sakta hoon. Hamara personal loan ₹50,000 se ₹25 lakh tak "
    "available hai, interest rate 10.5% per annum se shuru hoti hai. "
    "Aap salaried hain ya self-employed?",

    "Salaried customers ke liye minimum ₹20,000 monthly income chahiye aur "
    "current job mein 6 months. Aapki approximate monthly income kya hai? "
    "Iske base par main aapke liye best EMI plan suggest kar sakta hoon.",

    "EMI ki chinta bilkul valid hai. 36 mahine ke liye ₹3 lakh loan par "
    "EMI approximately ₹9,500 per month hogi at 12% rate. "
    "Yeh aapke budget mein fit hota hai?",

    "Bahut achha! Proceeding se pehle kya main aapka thoda basic information "
    "le sakta hoon? Yeh sirf application ke liye hai, koi bhi information "
    "bina aapki permission ke share nahi hogi. Aapka poora naam kya hai?",

    "Thank you! Aur aapki date of birth kya hai?",

    "Noted. Aapka mobile number aur email address please?",

    "Aur aapka current residential address kya hai?",

    "Perfect! Maine aapki saari details note kar li hain. "
    "Aapko contact karne ka preferred tarika kya hai – WhatsApp, call, ya email?",

    "Bahut shukriya aapka! Maine aapki application submit kar di hai. "
    "Reference number hai SV-2024-00123. Hamari team 24–48 hours mein "
    "aapse contact karegi. Koi aur sawaal?",
]

_CUSTOMER_MOCK: list[str] = [
    "Haan, actually main soch raha tha loan ke baare mein. "
    "Lekin pehle mujhe interest rates samjhao – "
    "aajkal bahut zyada charge karte hain sab.",

    "10.5% reasonable lagti hai. Lekin processing fee kya hai? "
    "Aur koi hidden charges toh nahi hain na?",

    "Main salaried hoon, IT company mein. Monthly income ₹65,000 hai. "
    "Mujhe around ₹3 lakh chahiye – ghar ki renovation ke liye. "
    "Lekin EMI ₹10,000 se zyada nahi honi chahiye.",

    "Okay, ₹9,500 EMI acceptable hai. Documents kitne chahiye? "
    "Aur approval mein kitna time lagta hai?",

    "Theek hai, main proceed karna chahta hoon. "
    "Mera naam Rahul Sharma hai.",

    "Date of birth 15 March 1990 hai.",

    "Number 9876543210, email rahul.sharma@example.com.",

    "Address hai 42, Green Park Colony, Pune, Maharashtra – 411001.",

    "WhatsApp pe contact karna prefer karunga. "
    "Kitne din mein loan disburse hoga?",

    "Theek hai, samajh gaya. Shukriya information ke liye!",
]


class MockLLM(BaseChatModel):
    """
    Deterministic round-robin mock.
    Cycles through realistic Hinglish dialogue for zero-credential demos.
    Class-level counters reset on process restart.
    """
    temperature: float = 0.7
    _sales_idx: int = 0
    _customer_idx: int = 0

    @property
    def _llm_type(self) -> str:
        return "mock"

    def _generate(self, messages: list[BaseMessage], **kwargs: Any):  # type: ignore[override]
        from langchain_core.outputs import ChatGeneration, ChatResult
        return ChatResult(generations=[
            ChatGeneration(message=AIMessage(content=self._pick(messages)))
        ])

    async def _agenerate(self, messages: list[BaseMessage], **kwargs: Any):  # type: ignore[override]
        from langchain_core.outputs import ChatGeneration, ChatResult
        return ChatResult(generations=[
            ChatGeneration(message=AIMessage(content=self._pick(messages)))
        ])

    def _pick(self, messages: list[BaseMessage]) -> str:
        sys_text = next(
            (m.content.lower() for m in messages if isinstance(m, SystemMessage)),
            "",
        )
        if "sales" in sys_text or "representative" in sys_text or "arjun" in sys_text:
            idx = MockLLM._sales_idx % len(_SALES_MOCK)
            MockLLM._sales_idx += 1
            return _SALES_MOCK[idx]
        else:
            idx = MockLLM._customer_idx % len(_CUSTOMER_MOCK)
            MockLLM._customer_idx += 1
            return _CUSTOMER_MOCK[idx]
