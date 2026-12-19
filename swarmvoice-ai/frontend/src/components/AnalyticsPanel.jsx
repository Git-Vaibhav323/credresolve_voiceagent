import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis } from 'recharts'
import { TrendingUp, Clock, MessageSquare, AlertCircle, Star, Target } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const INTEREST_VALUES = { very_low: 10, low: 25, medium: 50, high: 75, very_high: 95 }
const STAGE_ORDER = ['greeting', 'discovery', 'pitch', 'objection_handling', 'kyc_consent', 'kyc_collection', 'summary', 'closing']

export function AnalyticsPanel() {
  const { state } = useSimulation()
  const { analytics, supervisorState } = state

  const interestScore = INTEREST_VALUES[analytics.customer_interest] || 50
  const stageIndex = STAGE_ORDER.indexOf(analytics.sales_stage)
  const stageProgress = stageIndex >= 0 ? Math.round(((stageIndex + 1) / STAGE_ORDER.length) * 100) : 0

  const radarData = [
    { subject: 'Interest', A: interestScore },
    { subject: 'KYC', A: analytics.kyc_completion || 0 },
    { subject: 'Quality', A: analytics.conversation_quality || 0 },
    { subject: 'Progress', A: stageProgress },
    { subject: 'Speed', A: analytics.avg_response_time > 0 ? Math.max(0, 100 - analytics.avg_response_time * 20) : 50 },
  ]

  return (
    <div className="glass-card rounded-2xl p-5 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2 pb-3 border-b border-[#1e2d4a]">
        <TrendingUp className="w-4 h-4 text-pink-400" />
        <h2 className="text-sm font-semibold text-slate-200">Analytics</h2>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <StatCard
          icon={<MessageSquare className="w-3.5 h-3.5" />}
          label="Turns"
          value={analytics.total_turns}
          color="blue"
        />
        <StatCard
          icon={<Clock className="w-3.5 h-3.5" />}
          label="Duration"
          value={formatDuration(analytics.duration_seconds)}
          color="cyan"
        />
        <StatCard
          icon={<AlertCircle className="w-3.5 h-3.5" />}
          label="Objections"
          value={analytics.objections_raised || 0}
          color="yellow"
        />
        <StatCard
          icon={<Target className="w-3.5 h-3.5" />}
          label="KYC"
          value={`${Math.round(analytics.kyc_completion || 0)}%`}
          color="emerald"
        />
        <StatCard
          icon={<Star className="w-3.5 h-3.5" />}
          label="Quality"
          value={`${Math.round(analytics.conversation_quality || 0)}`}
          color="purple"
        />
        <StatCard
          icon={<Clock className="w-3.5 h-3.5" />}
          label="Avg Response"
          value={`${(analytics.avg_response_time || 0).toFixed(1)}s`}
          color="orange"
        />
      </div>

      {/* Customer interest gauge */}
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-slate-500">Customer Interest</span>
          <span className={`font-medium capitalize ${interestColor(analytics.customer_interest)}`}>
            {(analytics.customer_interest || 'medium').replace(/_/g, ' ')}
          </span>
        </div>
        <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${interestScore}%`,
              background: `linear-gradient(90deg, #ef4444 0%, #f59e0b 50%, #10b981 100%)`,
            }}
          />
        </div>
      </div>

      {/* Sales stage progress */}
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-slate-500">Sales Stage</span>
          <span className="text-slate-300 font-medium capitalize">
            {(analytics.sales_stage || 'greeting').replace(/_/g, ' ')}
          </span>
        </div>
        <div className="flex gap-0.5">
          {STAGE_ORDER.map((stage, i) => (
            <div
              key={stage}
              title={stage.replace(/_/g, ' ')}
              className={`flex-1 h-1.5 rounded-full transition-all duration-500 ${
                i <= stageIndex ? 'bg-blue-500' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Radar chart */}
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData} margin={{ top: 0, right: 10, bottom: 0, left: 10 }}>
            <PolarGrid stroke="#1e2d4a" />
            <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 10 }} />
            <Radar name="Score" dataKey="A" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.15} strokeWidth={1.5} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Outcome */}
      {analytics.sales_outcome && (
        <div className={`text-center py-2.5 rounded-xl text-sm font-semibold ${outcomeStyle(analytics.sales_outcome)}`}>
          {outcomeLabel(analytics.sales_outcome)}
        </div>
      )}
    </div>
  )
}

function StatCard({ icon, label, value, color }) {
  const colorMap = {
    blue: 'text-blue-400',
    cyan: 'text-cyan-400',
    yellow: 'text-yellow-400',
    emerald: 'text-emerald-400',
    purple: 'text-purple-400',
    orange: 'text-orange-400',
  }
  return (
    <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-800/50">
      <div className={`flex items-center gap-1.5 mb-1 ${colorMap[color]}`}>
        {icon}
        <span className="text-[10px] text-slate-500">{label}</span>
      </div>
      <p className="text-lg font-bold text-slate-100">{value ?? '—'}</p>
    </div>
  )
}

function interestColor(interest) {
  const map = {
    very_high: 'text-emerald-400',
    high: 'text-green-400',
    medium: 'text-yellow-400',
    low: 'text-orange-400',
    very_low: 'text-red-400',
  }
  return map[interest] || 'text-slate-400'
}

function outcomeStyle(outcome) {
  const map = {
    converted: 'bg-emerald-900/30 text-emerald-300 border border-emerald-800/40',
    not_converted: 'bg-red-900/30 text-red-300 border border-red-800/40',
    follow_up: 'bg-yellow-900/30 text-yellow-300 border border-yellow-800/40',
  }
  return map[outcome] || 'bg-slate-800 text-slate-400'
}

function outcomeLabel(outcome) {
  const map = {
    converted: '✅ Converted',
    not_converted: '❌ Not Converted',
    follow_up: '🔄 Follow-up Required',
  }
  return map[outcome] || outcome
}

function formatDuration(secs) {
  if (!secs) return '0s'
  const m = Math.floor(secs / 60)
  const s = Math.floor(secs % 60)
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}
