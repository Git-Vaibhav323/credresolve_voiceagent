"""
Thin wrapper that returns a LangChain chat model based on configured provider.
Falls back to a deterministic mock when no API key is set, so the UI always
demonstrates something even without credentials.
"""

from __future__ import annotations

import json
import logging
import random
from typing import Any

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage

from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


def get_llm(temperature: float = 0.7) -> BaseChatModel:
    """Return a configured LangChain chat model."""
    if settings.llm_provider == "openai" and settings.openai_api_key:
        from langchain_openai import ChatOpenAI  # type: ignore
        return ChatOpenAI(
            model=settings.openai_model,
            api_key=settings.openai_api_key,
            temperature=temperature,
            max_tokens=512,
        )
    if settings.llm_provider == "gemini" and settings.google_api_key:
        try:
            from langchain_google_genai import ChatGoogleGenerativeAI  # type: ignore
            return ChatGoogleGenerativeAI(
                model="gemini-1.5-flash",
                google_api_key=settings.google_api_key,
                temperature=temperature,
            )
        except ImportError:
            logger.warning("langchain-google-genai not installed; using mock LLM.")
    logger.warning("No LLM API key configured – using MockLLM for demonstration.")
    return MockLLM(temperature=temperature)


# ── Mock LLM for zero-credential demo ────────────────────────────────────────

_SALES_MOCK: list[str] = [
    "Namaste! Main aapka virtual sales representative hoon. Main aapko hamare personal loan options ke baare mein batana chahta hoon. Kya aap loan ki talash mein hain?",
    "Bilkul! Hamara QuickCash Personal Loan ₹50,000 se lekar ₹25 lakh tak ki rakam offer karta hai, with interest rates starting at 10.5% per annum. Aap salaried hain ya self-employed?",
    "Ek salaried customer ke liye, aapko minimum ₹20,000 monthly income chahiye aur 6 months ki current employment. Aapki monthly income approximately kitni hai?",
    "EMI concern bilkul samajh mein aata hai. Hamari flexible tenure 12 se 60 months tak hai. Agar aap ₹3 lakh 36 months ke liye lete hain, to EMI approximately ₹9,500 per month hogi at 12% rate. Yeh affordable lagta hai aapko?",
    "Great! To proceed, kya main aapka basic information le sakta hoon? Yeh sirf verification ke liye hai. Aapka poora naam kya hai?",
    "Perfect! Aur aapki date of birth kya hai?",
    "Thank you! Aapka contact number aur email address kya hai?",
    "Wonderful! Main aapki details note kar raha hoon. Aapki residential address kya hai?",
    "Excellent! Maine aapki saari details collect kar li hain. Aapka application process ho chuka hai. Hamari team 24-48 hours mein aapse contact karegi. Koi aur sawaal?",
    "Bahut shukriya aapka samay dene ke liye! Aapka application number hai SV-2024-00123. Hum jaldi hi aapse milenge!",
]

_CUSTOMER_MOCK: list[str] = [
    "Haan, main thodi curious hoon. Lekin pehle mujhe interest rates samjhaiye – aajkal sab log high interest charge karte hain.",
    "Okay, 10.5% reasonable lagti hai. Lekin processing fee kya hai? Aur koi hidden charges toh nahi hain?",
    "Mujhe around ₹3 lakh chahiye – ghar ki renovation ke liye. Lekin EMI ₹10,000 se zyada nahi honi chahiye.",
    "Main salaried hoon – ek IT company mein. Monthly income ₹65,000 hai. Credit score around 740 hai mera.",
    "Okay, agar EMI approximately ₹9,500 hai to theek lag raha hai. Documents kitne chahiye?",
    "Mera naam Rahul Sharma hai.",
    "Date of birth 15 March 1990 hai.",
    "Number 9876543210 hai, aur email rahul.sharma@example.com.",
    "Address hai 42, Green Park Colony, Pune, Maharashtra – 411001.",
    "Theek hai, main WhatsApp pe contact prefer karta hoon. Aage kya hoga?",
]


class MockLLM(BaseChatModel):
    """
    Deterministic round-robin mock used when no real LLM key is provided.
    Produces realistic-looking Hinglish dialogue so the demo still flows.
    """
    temperature: float = 0.7
    _sales_idx: int = 0
    _customer_idx: int = 0

    @property
    def _llm_type(self) -> str:
        return "mock"

    def _generate(self, messages: list[BaseMessage], **kwargs: Any):  # type: ignore[override]
        from langchain_core.outputs import ChatGeneration, ChatResult
        text = self._pick_response(messages)
        return ChatResult(generations=[ChatGeneration(message=AIMessage(content=text))])

    async def _agenerate(self, messages: list[BaseMessage], **kwargs: Any):  # type: ignore[override]
        from langchain_core.outputs import ChatGeneration, ChatResult
        text = self._pick_response(messages)
        return ChatResult(generations=[ChatGeneration(message=AIMessage(content=text))])

    def _pick_response(self, messages: list[BaseMessage]) -> str:
        # Identify which agent this is from the system prompt
        system_text = ""
        for m in messages:
            if isinstance(m, SystemMessage):
                system_text = m.content.lower()
                break
        if "sales" in system_text or "representative" in system_text:
            pool = _SALES_MOCK
            idx = MockLLM._sales_idx % len(pool)
            MockLLM._sales_idx += 1
        else:
            pool = _CUSTOMER_MOCK
            idx = MockLLM._customer_idx % len(pool)
            MockLLM._customer_idx += 1
        return pool[idx]
