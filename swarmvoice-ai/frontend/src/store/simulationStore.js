/**
 * Lightweight global state via React Context + useReducer.
 * No external state library needed.
 */
import { createContext, useContext, useReducer, useRef } from 'react'

const INITIAL = {
  sessionId: null,
  status: 'idle',           // idle | running | paused | completed | error
  config: null,

  // Agent display state
  salesActivity: 'idle',    // idle | thinking | speaking | generating_tts
  customerActivity: 'idle',
  salesText: '',
  customerText: '',

  // Conversation
  messages: [],

  // Supervisor
  supervisorState: {
    sales_stage: 'greeting',
    customer_interest: 'medium',
    kyc_status: 'not_started',
    next_action: '',
    objections_raised: 0,
    conversation_complete: false,
    sales_outcome: null,
    conversation_quality: 0,
  },

  // KYC
  kycFields: [],
  kycCompletion: 0,

  // Analytics
  analytics: {
    total_turns: 0,
    duration_seconds: 0,
    customer_interest: 'medium',
    sales_stage: 'greeting',
    objections_raised: 0,
    kyc_completion: 0,
    conversation_quality: 0,
    avg_response_time: 0,
    sales_outcome: null,
  },

  // Activity log
  activityLog: [],

  // Final report
  report: null,

  // Connection
  wsConnected: false,

  // Error
  error: null,
}

function reducer(state, action) {
  switch (action.type) {
    case 'SESSION_STARTED':
      return {
        ...INITIAL,
        sessionId: action.payload.session_id,
        status: 'running',
        config: action.payload.config,
        activityLog: [
          { id: Date.now(), icon: '🚀', text: 'Simulation started', time: new Date().toLocaleTimeString() },
        ],
      }

    case 'AGENT_ACTIVITY': {
      const { agent, activity, text } = action.payload
      const isSales = agent === 'sales_agent'
      const logEntry = {
        id: Date.now() + Math.random(),
        icon: isSales ? '💼' : '👤',
        text: `${isSales ? 'Sales Agent' : 'Customer Agent'}: ${_activityLabel(activity)}`,
        time: new Date().toLocaleTimeString(),
      }
      return {
        ...state,
        salesActivity: isSales ? activity : state.salesActivity,
        customerActivity: !isSales ? activity : state.customerActivity,
        salesText: isSales && text ? text : state.salesText,
        customerText: !isSales && text ? text : state.customerText,
        activityLog: [logEntry, ...state.activityLog].slice(0, 50),
      }
    }

    case 'NEW_MESSAGE':
      return {
        ...state,
        messages: [...state.messages, action.payload],
      }

    case 'SUPERVISOR_UPDATE':
      return {
        ...state,
        supervisorState: { ...state.supervisorState, ...action.payload },
        activityLog: [
          {
            id: Date.now() + Math.random(),
            icon: '🧠',
            text: `Supervisor: stage=${action.payload.sales_stage || '?'}, interest=${action.payload.customer_interest || '?'}`,
            time: new Date().toLocaleTimeString(),
          },
          ...state.activityLog,
        ].slice(0, 50),
      }

    case 'KYC_UPDATE':
      return {
        ...state,
        kycFields: action.payload.fields || state.kycFields,
        kycCompletion: action.payload.completion_pct || state.kycCompletion,
        activityLog: action.payload.completion_pct > state.kycCompletion
          ? [
              {
                id: Date.now() + Math.random(),
                icon: '✅',
                text: `KYC updated – ${action.payload.completion_pct}% complete`,
                time: new Date().toLocaleTimeString(),
              },
              ...state.activityLog,
            ].slice(0, 50)
          : state.activityLog,
      }

    case 'ANALYTICS_UPDATE':
      return {
        ...state,
        analytics: { ...state.analytics, ...action.payload },
      }

    case 'CONVERSATION_ENDED':
      return {
        ...state,
        status: 'completed',
        report: action.payload,
        salesActivity: 'idle',
        customerActivity: 'idle',
        activityLog: [
          {
            id: Date.now(),
            icon: '🏁',
            text: `Conversation ended – outcome: ${action.payload.sales_outcome || 'N/A'}`,
            time: new Date().toLocaleTimeString(),
          },
          ...state.activityLog,
        ].slice(0, 50),
      }

    case 'SET_STATUS':
      return { ...state, status: action.payload }

    case 'SET_WS_CONNECTED':
      return { ...state, wsConnected: action.payload }

    case 'SET_ERROR':
      return { ...state, error: action.payload, status: 'error' }

    case 'RESET':
      return INITIAL

    default:
      return state
  }
}

function _activityLabel(activity) {
  const map = {
    idle: 'idle',
    thinking: 'thinking…',
    speaking: 'speaking',
    listening: 'listening',
    processing_asr: 'transcribing audio',
    generating_tts: 'generating voice',
  }
  return map[activity] || activity
}

// ── Context ───────────────────────────────────────────────────────────────────
const SimulationContext = createContext(null)

export function SimulationProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, INITIAL)
  return (
    <SimulationContext.Provider value={{ state, dispatch }}>
      {children}
    </SimulationContext.Provider>
  )
}

export function useSimulation() {
  const ctx = useContext(SimulationContext)
  if (!ctx) throw new Error('useSimulation must be inside SimulationProvider')
  return ctx
}
