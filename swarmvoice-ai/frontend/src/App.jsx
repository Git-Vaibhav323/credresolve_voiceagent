import { useState, useCallback, useEffect } from 'react'
import { FileText } from 'lucide-react'

import { useWebSocket }   from './hooks/useWebSocket'
import { useSimulation }  from './store/simulationStore'
import { api }            from './api/client'

import { Header }             from './components/Header'
import { ConfigPanel }        from './components/ConfigPanel'
import { AgentCard }          from './components/AgentCard'
import {
  ConversationMonitor,
  AudioQueueProvider,
  useSharedAudioQueue,
} from './components/ConversationMonitor'
import { ActivityMonitor }    from './components/ActivityMonitor'
import { KYCPanel }           from './components/KYCPanel'
import { AnalyticsPanel }     from './components/AnalyticsPanel'
import { SimulationControls } from './components/SimulationControls'
import { ReportModal }        from './components/ReportModal'

/* Wrap everything in AudioQueueProvider so the shared Web Audio context
   is available to both ConversationMonitor and the Start button */
export default function App() {
  return (
    <AudioQueueProvider>
      <AppInner />
    </AudioQueueProvider>
  )
}

function AppInner() {
  const { state, dispatch } = useSimulation()
  const [reportOpen, setReportOpen] = useState(false)

  /* Get shared audio queue — unlockAudio() must be called inside a click
     handler (the Start Simulation button) to satisfy browser autoplay policy.
     After that one unlock, all subsequent audio plays automatically. */
  const audioQueue = useSharedAudioQueue()

  /* ── WebSocket handler ── */
  const handleWSMessage = useCallback((event) => {
    const { type, payload } = event
    switch (type) {
      case 'session_started':   dispatch({ type: 'SESSION_STARTED',   payload }); break
      case 'agent_activity':    dispatch({ type: 'AGENT_ACTIVITY',    payload }); break
      case 'new_message':       dispatch({ type: 'NEW_MESSAGE',       payload }); break
      case 'supervisor_update': dispatch({ type: 'SUPERVISOR_UPDATE', payload }); break
      case 'kyc_update':        dispatch({ type: 'KYC_UPDATE',        payload }); break
      case 'analytics_update':  dispatch({ type: 'ANALYTICS_UPDATE',  payload }); break
      case 'conversation_ended':
        dispatch({ type: 'CONVERSATION_ENDED', payload })
        setReportOpen(true)
        break
      case 'error':
        dispatch({ type: 'SET_ERROR', payload: payload.error })
        break
    }
  }, [dispatch])

  const { connected, send } = useWebSocket(state.sessionId, handleWSMessage)

  useEffect(() => {
    dispatch({ type: 'SET_WS_CONNECTED', payload: connected })
  }, [connected, dispatch])

  /* ── Simulation controls ── */

  async function handleStart(config) {
    // THIS is a user-gesture click — unlock the Web Audio context HERE
    // so all subsequent audio plays automatically without any extra click.
    audioQueue?.unlockAudio()

    const res = await api.startSimulation(config)
    dispatch({ type: 'SESSION_STARTED', payload: { session_id: res.session_id, config } })
  }

  async function handlePause() {
    if (!state.sessionId) return
    await api.pauseSimulation(state.sessionId)
    dispatch({ type: 'SET_STATUS', payload: 'paused' })
  }

  async function handleResume() {
    if (!state.sessionId) return
    await api.resumeSimulation(state.sessionId)
    dispatch({ type: 'SET_STATUS', payload: 'running' })
  }

  async function handleStop() {
    if (!state.sessionId) return
    audioQueue?.clearQueue()
    await api.stopSimulation(state.sessionId)
    dispatch({ type: 'SET_STATUS', payload: 'completed' })
  }

  function handleRestart() {
    audioQueue?.clearQueue()
    dispatch({ type: 'RESET' })
  }

  function handleInjectObjection(o) { send('inject_objection', { objection: o }) }
  function handleChangePersona(id)  { send('change_persona',   { persona_id: id }) }

  const salesVoice   = state.config?.sales_voice    || 'aditya'
  const custVoice    = state.config?.customer_voice || 'priya'
  const personaLabel = state.config?.persona_id?.replace(/_/g, ' ') || ''
  const isActive     = state.status === 'running' || state.status === 'paused'
  const ss           = state.supervisorState

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-1)] overflow-x-hidden">
      <Header />

      <main className="flex-1 w-full max-w-[1700px] mx-auto px-3 py-4
        grid grid-cols-1 lg:grid-cols-[300px_1fr_280px] xl:grid-cols-[320px_1fr_300px]
        gap-4 items-start">

        {/* ━━━━ LEFT ━━━━ */}
        <aside className="flex flex-col gap-4 min-w-0">
          <ConfigPanel onStart={handleStart} />

          {state.status !== 'idle' && (
            <SimulationControls
              onPause={handlePause}
              onResume={handleResume}
              onStop={handleStop}
              onRestart={handleRestart}
              onInjectObjection={handleInjectObjection}
              onChangePersona={handleChangePersona}
            />
          )}

          {state.status === 'completed' && state.report && (
            <button
              onClick={() => setReportOpen(true)}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm
                font-medium bg-blue-900/20 border border-blue-700/40 text-blue-300
                hover:bg-blue-900/35 transition-all"
            >
              <FileText className="w-4 h-4" />
              View Full Report
            </button>
          )}
        </aside>

        {/* ━━━━ CENTRE ━━━━ */}
        <section className="flex flex-col gap-4 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AgentCard
              role="sales_agent"
              name="Sales Agent"
              voice={salesVoice}
              activity={state.salesActivity}
              currentText={state.salesText}
            />
            <AgentCard
              role="customer_agent"
              name="Customer Agent"
              voice={custVoice}
              persona={personaLabel}
              activity={state.customerActivity}
              currentText={state.customerText}
            />
          </div>

          {isActive && ss && <SupervisorStrip ss={ss} />}

          <div className="h-[440px] min-h-0">
            <ConversationMonitor />
          </div>
        </section>

        {/* ━━━━ RIGHT ━━━━ */}
        <aside className="flex flex-col gap-4 min-w-0">
          <div className="h-52"><ActivityMonitor /></div>
          <KYCPanel />
          <AnalyticsPanel />
        </aside>
      </main>

      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  )
}

/* ── Supervisor strip ── */
function SupervisorStrip({ ss }) {
  const stageColor = {
    greeting: 'text-cyan-400', discovery: 'text-blue-400', pitch: 'text-purple-400',
    objection_handling: 'text-yellow-400', kyc_consent: 'text-orange-400',
    kyc_collection: 'text-emerald-400', summary: 'text-pink-400', closing: 'text-slate-400',
  }
  return (
    <div className="card px-4 py-2.5 flex items-center gap-4 overflow-x-auto text-xs shrink-0">
      <span className="text-slate-600 shrink-0 font-medium">🧠 Supervisor</span>
      <Pill label="Stage"      val={(ss.sales_stage       || '—').replace(/_/g,' ')} color={stageColor[ss.sales_stage] || 'text-slate-400'} />
      <Pill label="Interest"   val={(ss.customer_interest || '—').replace(/_/g,' ')} color="text-slate-300" />
      <Pill label="KYC"        val={(ss.kyc_status        || '—').replace(/_/g,' ')} color="text-slate-300" />
      <Pill label="Objections" val={ss.objections_raised ?? 0}                        color="text-yellow-400" />
      {ss.next_action && (
        <span className="ml-auto text-slate-600 italic truncate max-w-[180px] shrink-0">
          {ss.next_action.replace(/_/g,' ')}
        </span>
      )}
    </div>
  )
}

function Pill({ label, val, color }) {
  return (
    <div className="shrink-0 flex items-center gap-1.5">
      <span className="text-slate-600">{label}:</span>
      <span className={`font-semibold capitalize ${color}`}>{val}</span>
    </div>
  )
}
