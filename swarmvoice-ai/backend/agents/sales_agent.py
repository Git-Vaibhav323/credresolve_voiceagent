"""
Sales Agent – LLM-powered sales representative.
Maintains its own message history and generates contextually aware responses.
"""

from __future__ import annotations

import logging
from typing import Optional

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from tenacity import retry, stop_after_attempt, wait_exponential

from agents.llm_client import get_llm
from agents.prompts import sales_agent_system_prompt

logger = logging.getLogger(__name__)


class SalesAgent:
    def __init__(
        self,
        product_info: dict,
        language: str = "hinglish",
        persona_label: str = "Customer",
        temperature: float = 0.7,
    ) -> None:
        self.product_info = product_info
        self.language = language
        self.persona_label = persona_label
        self._llm = get_llm(temperature=temperature)
        self._history: list = []  # LangChain message objects
        self._system_prompt = sales_agent_system_prompt(product_info, language, persona_label)
        self._injected_context: Optional[str] = None  # supervisor hint

    # ── Public API ─────────────────────────────────────────────────────────────

    async def generate_opening(self) -> str:
        """Generate the very first message to start the conversation."""
        self._history = []  # fresh start
        return await self._call_llm(user_turn=None, opening=True)

    async def respond_to(self, customer_message: str, supervisor_hint: Optional[str] = None) -> str:
        """Generate a response to the customer's message."""
        self._injected_context = supervisor_hint
        return await self._call_llm(user_turn=customer_message)

    def inject_objection(self, objection_text: str) -> None:
        """Force the agent to handle a specific objection on the next turn."""
        self._injected_context = (
            f"[SUPERVISOR INSTRUCTION] The customer has raised the following objection: "
            f"'{objection_text}'. Address it directly in your next response."
        )

    # ── Private helpers ────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def _call_llm(self, user_turn: Optional[str], opening: bool = False) -> str:
        messages = [SystemMessage(content=self._system_prompt)]

        # Inject supervisor hint as a system addendum
        if self._injected_context:
            messages.append(SystemMessage(content=self._injected_context))
            self._injected_context = None

        # Add conversation history
        messages.extend(self._history)

        if opening:
            messages.append(HumanMessage(content="[Start the conversation with a warm greeting.]"))
        else:
            messages.append(HumanMessage(content=user_turn or ""))

        try:
            response = await self._llm.ainvoke(messages)
            text = response.content.strip()
        except Exception as exc:
            logger.error("Sales agent LLM error: %s", exc, exc_info=True)
            raise

        # Update history (keep last 20 exchanges to bound token usage)
        if not opening:
            self._history.append(HumanMessage(content=user_turn or ""))
        self._history.append(AIMessage(content=text))
        if len(self._history) > 40:
            self._history = self._history[-40:]

        logger.debug("[SalesAgent] Generated: %.80s…", text)
        return text
