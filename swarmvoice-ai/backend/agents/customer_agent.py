"""
Customer Agent – simulates a real human customer with a configurable persona.
Maintains independent conversation history from the Sales Agent.
"""

from __future__ import annotations

import logging
from typing import Optional

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from tenacity import retry, stop_after_attempt, wait_exponential

from agents.llm_client import get_llm
from agents.prompts import customer_agent_system_prompt

logger = logging.getLogger(__name__)


class CustomerAgent:
    def __init__(
        self,
        persona: dict,
        product_category: str = "personal_loan",
        language: str = "hinglish",
        temperature: float = 0.8,
    ) -> None:
        self.persona = persona
        self.product_category = product_category
        self.language = language
        self._llm = get_llm(temperature=temperature)
        self._history: list = []
        self._system_prompt = customer_agent_system_prompt(persona, product_category, language)

    # ── Public API ─────────────────────────────────────────────────────────────

    async def respond_to(self, sales_message: str) -> str:
        """Generate a customer response to the sales agent's message."""
        return await self._call_llm(sales_message)

    def change_persona(self, new_persona: dict) -> None:
        """Hot-swap persona during a running session."""
        self.persona = new_persona
        self._system_prompt = customer_agent_system_prompt(
            new_persona, self.product_category, self.language
        )
        logger.info("CustomerAgent: persona switched to '%s'", new_persona.get("id"))

    # ── Private helpers ────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def _call_llm(self, sales_message: str) -> str:
        messages = [SystemMessage(content=self._system_prompt)]
        messages.extend(self._history)
        messages.append(HumanMessage(content=sales_message))

        try:
            response = await self._llm.ainvoke(messages)
            text = response.content.strip()
        except Exception as exc:
            logger.error("Customer agent LLM error: %s", exc, exc_info=True)
            raise

        # Update history
        self._history.append(HumanMessage(content=sales_message))
        self._history.append(AIMessage(content=text))
        if len(self._history) > 40:
            self._history = self._history[-40:]

        logger.debug("[CustomerAgent] Generated: %.80s…", text)
        return text
