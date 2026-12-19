"""
LangGraph state machine that orchestrates the three agents.

Graph nodes:
  sales_turn     – Sales Agent generates a response
  customer_turn  – Customer Agent generates a response
  supervisor_turn – Supervisor analyses the exchange and decides what comes next
  end_node       – Finalises the conversation

Edge routing is driven entirely by SupervisorState.
"""

from __future__ import annotations

import logging
from typing import Any, TypedDict, Optional

from langgraph.graph import END, StateGraph

logger = logging.getLogger(__name__)


# ── Shared graph state ────────────────────────────────────────────────────────

class GraphState(TypedDict):
    session_id: str
    turn_number: int
    max_turns: int
    sales_message: str          # last sales agent output
    customer_message: str       # last customer agent output
    supervisor_state: dict      # serialised SupervisorState dict
    conversation_complete: bool
    error: Optional[str]


# ── Node implementations ──────────────────────────────────────────────────────
# Each node receives the full GraphState dict and returns a partial update.
# The actual agent objects live in ConversationManager and are injected via
# closures when build_graph() is called.

def build_graph(
    sales_agent,
    customer_agent,
    supervisor_agent,
    on_sales_message,     # async callback(session_id, text)
    on_customer_message,  # async callback(session_id, text)
    on_supervisor_update, # async callback(session_id, state)
):
    """
    Build and compile the LangGraph StateGraph.
    Returns a compiled graph (CompiledStateGraph).
    """

    # ── Node: sales turn ──────────────────────────────────────────────────────
    async def sales_turn(state: GraphState) -> dict:
        logger.debug("[Graph] Node: sales_turn (turn %d)", state["turn_number"])
        try:
            hint = state["supervisor_state"].get("next_action", "")
            if state["turn_number"] == 0:
                text = await sales_agent.generate_opening()
            else:
                text = await sales_agent.respond_to(
                    state["customer_message"],
                    supervisor_hint=hint,
                )
            await on_sales_message(state["session_id"], text)
            return {"sales_message": text, "error": None}
        except Exception as exc:
            logger.error("sales_turn error: %s", exc)
            fallback = "Ek second ruko, main dobara samjhata hoon."
            await on_sales_message(state["session_id"], fallback)
            return {"sales_message": fallback, "error": str(exc)}

    # ── Node: customer turn ───────────────────────────────────────────────────
    async def customer_turn(state: GraphState) -> dict:
        logger.debug("[Graph] Node: customer_turn (turn %d)", state["turn_number"])
        try:
            text = await customer_agent.respond_to(state["sales_message"])
            await on_customer_message(state["session_id"], text)
            return {"customer_message": text, "error": None}
        except Exception as exc:
            logger.error("customer_turn error: %s", exc)
            fallback = "Haan, theek hai. Aage batao."
            await on_customer_message(state["session_id"], fallback)
            return {"customer_message": fallback, "error": str(exc)}

    # ── Node: supervisor turn ─────────────────────────────────────────────────
    async def supervisor_turn(state: GraphState) -> dict:
        logger.debug("[Graph] Node: supervisor_turn")
        try:
            new_state = await supervisor_agent.analyse(
                sales_message=state["sales_message"],
                customer_message=state["customer_message"],
                turn_number=state["turn_number"],
                max_turns=state["max_turns"],
            )
            state_dict = new_state.model_dump()
            # Serialise KYCData nested object
            state_dict["kyc_data"] = new_state.kyc_data.model_dump()
            await on_supervisor_update(state["session_id"], state_dict)
            return {
                "supervisor_state": state_dict,
                "turn_number": state["turn_number"] + 1,
                "conversation_complete": new_state.conversation_complete,
            }
        except Exception as exc:
            logger.error("supervisor_turn error: %s", exc)
            return {
                "turn_number": state["turn_number"] + 1,
                "conversation_complete": state["turn_number"] + 1 >= state["max_turns"],
            }

    # ── Routing edge ──────────────────────────────────────────────────────────
    def should_continue(state: GraphState) -> str:
        if state.get("conversation_complete", False):
            return END
        return "sales_turn"

    # ── Build graph ───────────────────────────────────────────────────────────
    workflow = StateGraph(GraphState)

    workflow.add_node("sales_turn", sales_turn)
    workflow.add_node("customer_turn", customer_turn)
    workflow.add_node("supervisor_turn", supervisor_turn)

    workflow.set_entry_point("sales_turn")
    workflow.add_edge("sales_turn", "customer_turn")
    workflow.add_edge("customer_turn", "supervisor_turn")
    workflow.add_conditional_edges("supervisor_turn", should_continue)

    return workflow.compile()
