import { Wifi, WifiOff, Activity, Zap } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

export function Header() {
  const { state } = useSimulation()
  const { status, wsConnected, analytics } = state
  const isActive = status === 'running' || status === 'paused'

  const statusColor =
    status === 'running'   ? 'text-emerald-400' :
    status === 'paused'    ? 'text-yellow-400'  :
    status === 'error'     ? 'text-red-400'      :
    status === 'completed' ? 'text-blue-400'     : 'text-slate-500'

  return (
    <header className="sticky top-0 z-50 w-full border-b border-blue-900/30 bg-[#07091a]/95 backdrop-blur-md">
      <div className="max-w-[1700px] mx-auto px-4 h-14 flex items-center gap-4">

        {/* Logo */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <Zap className="w-4 h-4 text-white" />
            </div>
            {isActive && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-[#07091a] animate-pulse" />
            )}
          </div>
          <div>
            <h1 className="text-base font-bold gradient-text leading-none tracking-tight">SwarmVoice AI</h1>
            <p className="text-[10px] text-slate-500 leading-none mt-0.5">Multi-Agent Voice Platform</p>
          </div>
        </div>

        {/* Live stats strip — only while active */}
        {isActive && (
          <div className="hidden md:flex items-center gap-1 ml-4 flex-1 overflow-hidden">
            {[
              { label: 'Turns',    val: analytics.total_turns },
              { label: 'Duration', val: fmt(analytics.duration_seconds) },
              { label: 'Stage',    val: (analytics.sales_stage || 'greeting').replace(/_/g, ' ') },
              { label: 'Interest', val: (analytics.customer_interest || 'medium').replace(/_/g, ' ') },
            ].map(({ label, val }) => (
              <div key={label} className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900/60 border border-slate-800/60 shrink-0">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</span>
                <span className="text-xs font-semibold text-slate-200 capitalize">{val ?? '—'}</span>
              </div>
            ))}
          </div>
        )}

        {/* Right side */}
        <div className="ml-auto flex items-center gap-3 shrink-0">
          {/* WS */}
          <div className={`flex items-center gap-1.5 text-xs font-medium ${wsConnected ? 'text-emerald-400' : 'text-slate-600'}`}>
            {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{wsConnected ? 'Live' : 'Offline'}</span>
          </div>

          {/* System status */}
          <div className={`flex items-center gap-1.5 text-xs font-medium ${statusColor}`}>
            <Activity className="w-3.5 h-3.5" />
            <span className="capitalize hidden sm:inline">{status}</span>
          </div>

          {/* API health dot */}
          <div className="flex items-center gap-1 text-[10px] text-slate-500 border border-slate-800 rounded-full px-2 py-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
            API
          </div>
        </div>
      </div>
    </header>
  )
}

function fmt(secs) {
  if (!secs) return '0s'
  const m = Math.floor(secs / 60)
  const s = Math.floor(secs % 60)
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}
