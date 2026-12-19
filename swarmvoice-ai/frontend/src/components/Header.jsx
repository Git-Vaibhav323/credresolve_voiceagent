import { Wifi, WifiOff, Activity, Settings, Zap } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

export function Header({ onSettingsClick }) {
  const { state } = useSimulation()
  const { status, wsConnected, analytics } = state

  const isActive = status === 'running' || status === 'paused'

  return (
    <header className="flex items-center justify-between px-6 py-3 border-b border-[#1e2d4a] bg-[#0a0f1e]/90 backdrop-blur-sm sticky top-0 z-50">
      {/* Logo */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Zap className="w-5 h-5 text-white" />
          </div>
          {isActive && (
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#0a0f1e] animate-pulse" />
          )}
        </div>
        <div>
          <h1 className="text-lg font-bold gradient-text tracking-tight">SwarmVoice AI</h1>
          <p className="text-xs text-slate-500 leading-none">Multi-Agent Voice Platform</p>
        </div>
      </div>

      {/* Center – live stats */}
      {isActive && (
        <div className="hidden md:flex items-center gap-6 text-xs text-slate-400">
          <Stat label="Turns" value={analytics.total_turns} />
          <Stat label="Duration" value={formatDuration(analytics.duration_seconds)} />
          <Stat label="Stage" value={formatStage(analytics.sales_stage)} />
          <Stat label="Interest" value={analytics.customer_interest} />
        </div>
      )}

      {/* Right – connection indicators */}
      <div className="flex items-center gap-3">
        {/* WS status */}
        <div className={`flex items-center gap-1.5 text-xs font-medium ${wsConnected ? 'text-emerald-400' : 'text-slate-500'}`}>
          {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{wsConnected ? 'Live' : 'Offline'}</span>
        </div>

        {/* System status */}
        <div className={`flex items-center gap-1.5 text-xs font-medium ${
          status === 'running' ? 'text-emerald-400' :
          status === 'paused' ? 'text-yellow-400' :
          status === 'error' ? 'text-red-400' : 'text-slate-500'
        }`}>
          <Activity className="w-3.5 h-3.5" />
          <span className="capitalize hidden sm:inline">{status}</span>
        </div>

        <button
          onClick={onSettingsClick}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  )
}

function Stat({ label, value }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-slate-600">{label}:</span>
      <span className="text-slate-200 font-medium capitalize">{value ?? '—'}</span>
    </div>
  )
}

function formatDuration(secs) {
  if (!secs) return '0s'
  const m = Math.floor(secs / 60)
  const s = Math.floor(secs % 60)
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

function formatStage(stage) {
  if (!stage) return '—'
  return stage.replace(/_/g, ' ')
}
