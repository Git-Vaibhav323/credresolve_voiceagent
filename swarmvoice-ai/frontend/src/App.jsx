import { useState, useCallback } from 'react'
import { FileText } from 'lucide-react'

import { useWebSocket } from './hooks/useWebSocket'
import { useSimulation } from './store/simulationStore'
import { api } from './api/client'

import { Header } from './components/Header'
import { ConfigPanel } from './components/ConfigPanel'
import { AgentCard } from './components/AgentCard'
import { ConversationMonitor } from './components/ConversationMonitor'
import { ActivityMonitor } from './components/ActivityMonitor'
import { KYCPanel } from './components/KYCPanel'
import { AnalyticsPanel } from './components/AnalyticsPanel'
import { SimulationControls } from './components/SimulationControls'
import { ReportModal } from './components/ReportModal'

export default function App() {
  const { state, dispatch } = useSimulation()
  const [reportOpen, setReportOpen] = useState(false)

  // ── WebSocket message handler ───────────────────────────────────────────────
  const handleWSMessage = useCallback((event) => {
    const { type, payload } = event

    switch (type) {
      case 'session_started':
        dispatch({ type: 'SESSION_STARTED', payload })
        break
      case 'agent_activity':
        dispatch({ type: 'AGENT_ACTIVITY', payload })
        break
      case 'new_message':
        dispatch({ type: 'NEW_MESSAGE', payload })
        break
      case 'supervisor_update':
        dispatch({ type: 'SUPERVISOR_UPDATE', payload })
        break
      case 'kyc_update':
        dispatch({ type: 'KYC_UPDATE', payload })
        break
      case 'analytics_update':
        dispatch({ type: 'ANALYTICS_UPDATE', payload })
        break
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

  // Keep connected state in store
  const prevConnected = state.wsConnected
  if (connected !== prevConnected) {
    dispatch({ type: 'SET_WS_CONNECTED', payload: connected })
  }

  // ── Simulation control handlers ─────────────────────────────────────────────
  async function handleStart(config) {
    const res = await api.startSimulation(config)
    // SESSION_STARTED event arrives via WS; session_id used to subscribe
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
    await api.stopSimulation(state.sessionId)
    dispatch({ type: 'SET_STATUS', payload: 'completed' })
  }

  function handleRestart() {
    dispatch({ type: 'RESET' })
  }

  function handleInjectObjection(objection) {
    send('inject_objection', { objection })
  }

  function handleChangePersona(personaId) {
    send('change_persona', { persona_id: personaId })
  }

  // ── Derived display values ──────────────────────────────────────────────────
  const salesVoice = state.config?.sales_voice || 'arjun'
  const customerVoice = state.config?.customer_voice || 'anushka'
  const personaLabel = state.config?.persona_id?.replace(/_/g, ' ') || ''

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Header onSettingsClick={() => setReportOpen(state.status === 'completed')} />

      <main className="max-w-[1600px] mx-auto px-4 py-5 grid grid-cols-12 gap-4">

        {/* ── Left column: Config + Controls ─────────────────────────────── */}
        <aside className="col-span-12 lg:col-span-3 space-y-4">
          <ConfigPanel onStart={handleStart} />

          {(state.status !== 'idle') && (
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
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium
                bg-blue-600/20 border border-blue-600/40 text-blue-300 hover:bg-blue-600/30 transition-all"
            >
              <FileText className="w-4 h-4" />
              View Full Report
            </button>
          )}
        </aside>

        {/* ── Centre column: Agents + Conversation ──────────────────────── */}
        <section className="col-span-12 lg:col-span-6 space-y-4">
          {/* Agent cards */}
          <div className="grid grid-cols-2 gap-4">
            <AgentCard
              role="sales_agent"
              name="Arjun (Sales)"
              voice={salesVoice}
              activity={state.salesActivity}
              currentText={state.salesText}
            />
            <AgentCard
              role="customer_agent"
              name="Anushka (Customer)"
              voice={customerVoice}
              persona={personaLabel}
              activity={state.customerActivity}
              currentText={state.customerText}
            />
          </div>

          {/* Supervisor state strip */}
          {state.supervisorState && (
            <SupervisorStrip state={state.supervisorState} />
          )}

          {/* Conversation feed */}
          <div className="h-[420px]">
            <ConversationMonitor />
          </div>
        </section>

        {/* ── Right column: Activity + KYC + Analytics ──────────────────── */}
        <aside className="col-span-12 lg:col-span-3 space-y-4">
          <div className="h-48">
            <ActivityMonitor />
          </div>
          <KYCPanel />
          <AnalyticsPanel />
        </aside>
      </main>

      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  )
}

function SupervisorStrip({ state: ss }) {
  const stageColor = {
    greeting: 'text-cyan-400',
    discovery: 'text-blue-400',
    pitch: 'text-purple-400',
    objection_handling: 'text-yellow-400',
    kyc_consent: 'text-orange-400',
    kyc_collection: 'text-emerald-400',
    summary: 'text-pink-400',
    closing: 'text-slate-400',
  }

  return (
    <div className="glass-card rounded-xl px-4 py-2.5 flex items-center gap-6 text-xs overflow-x-auto">
      <span className="text-slate-600 shrink-0">🧠 Supervisor</span>
      <Pill label="Stage" value={ss.sales_stage?.replace(/_/g, ' ')} color={stageColor[ss.sales_stage]} />
      <Pill label="Interest" value={ss.customer_interest?.replace(/_/g, ' ')} color="text-slate-300" />
      <Pill label="KYC" value={ss.kyc_status?.replace(/_/g, ' ')} color="text-slate-300" />
      <Pill label="Objections" value={ss.objections_raised ?? 0} color="text-yellow-400" />
      <span className="ml-auto text-slate-600 shrink-0 max-w-[200px] truncate italic">
        {ss.next_action?.replace(/_/g, ' ')}
      </span>
    </div>
  )
}

function Pill({ label, value, color }) {
  return (
    <div className="shrink-0">
      <span className="text-slate-600">{label}: </span>
      <span className={`font-medium capitalize ${color}`}>{value ?? '—'}</span>
    </div>
  )
}
