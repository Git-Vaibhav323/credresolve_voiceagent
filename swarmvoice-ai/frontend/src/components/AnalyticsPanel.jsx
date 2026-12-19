import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer } from 'recharts'
import { TrendingUp, Clock, MessageSquare, AlertCircle, Star, Target } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const INTEREST_PCT = { very_low: 10, low: 25, medium: 50, high: 75, very_high: 95 }
const STAGES = ['greeting','discovery','pitch','objection_handling','kyc_consent','kyc_collection','summary','closing']

function fmtDur(s) {
  if (!s) return '0s'
  const m = Math.floor(s / 60), sec = Math.floor(s % 60)
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`
}

const INTEREST_COLOR = {
  very_high: 'text-emerald-400', high: 'text-green-400', medium: 'text-yellow-400',
  low: 'text-orange-400', very_low: 'text-red-400',
}
const OUTCOME_CLS = {
  converted:     'bg-emerald-900/30 text-emerald-300 border-emerald-800/40',
  not_converted: 'bg-red-900/30 text-red-300 border-red-800/40',
  follow_up:     'bg-yellow-900/30 text-yellow-300 border-yellow-800/40',
}
const OUTCOME_LBL = {
  converted: '✅ Converted', not_converted: '❌ Not Converted', follow_up: '🔄 Follow-up',
}

export function AnalyticsPanel() {
  const { state } = useSimulation()
  const { analytics } = state

  const iPct       = INTEREST_PCT[analytics.customer_interest] || 50
  const stageIdx   = STAGES.indexOf(analytics.sales_stage)
  const stagePct   = stageIdx >= 0 ? Math.round(((stageIdx + 1) / STAGES.length) * 100) : 0
  const speedScore = analytics.avg_response_time > 0
    ? Math.max(0, 100 - analytics.avg_response_time * 20) : 50

  const radarData = [
    { s: 'Interest', v: iPct },
    { s: 'KYC',      v: analytics.kyc_completion || 0 },
    { s: 'Quality',  v: analytics.conversation_quality || 0 },
    { s: 'Progress', v: stagePct },
    { s: 'Speed',    v: speedScore },
  ]

  return (
    <div className="card p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-blue-900/30 pb-3">
        <TrendingUp className="w-4 h-4 text-pink-400 shrink-0" />
        <span className="text-sm font-semibold text-slate-200">Analytics</span>
      </div>

      {/* Stat cards 2×3 */}
      <div className="grid grid-cols-2 gap-2">
        <Stat icon={<MessageSquare className="w-3.5 h-3.5" />} label="Turns"      value={analytics.total_turns ?? 0}                      color="blue"   />
        <Stat icon={<Clock        className="w-3.5 h-3.5" />} label="Duration"   value={fmtDur(analytics.duration_seconds)}               color="cyan"   />
        <Stat icon={<AlertCircle  className="w-3.5 h-3.5" />} label="Objections" value={analytics.objections_raised ?? 0}                  color="yellow" />
        <Stat icon={<Target       className="w-3.5 h-3.5" />} label="KYC"        value={`${Math.round(analytics.kyc_completion || 0)}%`}  color="emerald"/>
        <Stat icon={<Star         className="w-3.5 h-3.5" />} label="Quality"    value={Math.round(analytics.conversation_quality || 0)}  color="purple" />
        <Stat icon={<Clock        className="w-3.5 h-3.5" />} label="Avg resp."  value={`${(analytics.avg_response_time||0).toFixed(1)}s`} color="orange" />
      </div>

      {/* Customer interest gauge */}
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-slate-500">Customer Interest</span>
          <span className={`font-semibold capitalize ${INTEREST_COLOR[analytics.customer_interest] || 'text-slate-400'}`}>
            {(analytics.customer_interest || 'medium').replace(/_/g,' ')}
          </span>
        </div>
        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${iPct}%`, background: 'linear-gradient(90deg,#ef4444,#f59e0b,#10b981)' }}
          />
        </div>
      </div>

      {/* Stage progress */}
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-slate-500">Sales Stage</span>
          <span className="text-slate-300 font-medium capitalize">
            {(analytics.sales_stage || 'greeting').replace(/_/g,' ')}
          </span>
        </div>
        <div className="flex gap-0.5">
          {STAGES.map((s, i) => (
            <div
              key={s}
              title={s.replace(/_/g,' ')}
              className={`flex-1 h-1.5 rounded-full transition-all duration-500 ${i <= stageIdx ? 'bg-blue-500' : 'bg-slate-800'}`}
            />
          ))}
        </div>
      </div>

      {/* Radar chart */}
      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData} margin={{ top: 4, right: 14, bottom: 4, left: 14 }}>
            <PolarGrid stroke="rgba(59,130,246,0.15)" />
            <PolarAngleAxis dataKey="s" tick={{ fill: '#475569', fontSize: 10 }} />
            <Radar dataKey="v" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.18} strokeWidth={1.5} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Outcome */}
      {analytics.sales_outcome && (
        <div className={`text-center py-2 rounded-xl text-sm font-semibold border ${OUTCOME_CLS[analytics.sales_outcome] || 'bg-slate-800 text-slate-400 border-slate-700'}`}>
          {OUTCOME_LBL[analytics.sales_outcome] || analytics.sales_outcome}
        </div>
      )}
    </div>
  )
}

function Stat({ icon, label, value, color }) {
  const C = { blue:'text-blue-400', cyan:'text-cyan-400', yellow:'text-yellow-400', emerald:'text-emerald-400', purple:'text-purple-400', orange:'text-orange-400' }
  return (
    <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800/50">
      <div className={`flex items-center gap-1.5 mb-1.5 ${C[color]}`}>
        {icon}
        <span className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-base font-bold text-slate-100 leading-none">{value ?? '—'}</p>
    </div>
  )
}
