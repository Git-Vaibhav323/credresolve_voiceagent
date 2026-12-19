import { motion, AnimatePresence } from 'framer-motion'
import { X, FileText, Download } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

export function ReportModal({ open, onClose }) {
  const { state } = useSimulation()
  const { report } = state

  if (!report) return null

  function downloadReport() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `swarmvoice_report_${report.session_id?.slice(0, 8)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            onClick={e => e.stopPropagation()}
            className="glass-card rounded-2xl p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-400" />
                <h2 className="text-base font-semibold text-slate-100">Conversation Report</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={downloadReport}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                  title="Download JSON"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Outcome banner */}
            <div className={`text-center py-3 rounded-xl mb-5 font-semibold ${outcomeStyle(report.sales_outcome)}`}>
              {outcomeLabel(report.sales_outcome)}
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              <ReportStat label="Total Turns" value={report.total_turns} />
              <ReportStat label="Duration" value={formatDuration(report.duration_seconds)} />
              <ReportStat label="Persona" value={report.persona} />
              <ReportStat label="Product" value={report.product?.replace(/_/g, ' ')} />
              <ReportStat label="Language" value={report.language} />
              <ReportStat label="Stage Reached" value={report.sales_stage_reached?.replace(/_/g, ' ')} />
              <ReportStat label="Objections" value={report.objections_raised} />
              <ReportStat label="KYC Complete" value={`${report.kyc_completion_pct}%`} />
              <ReportStat label="Quality Score" value={report.conversation_quality?.toFixed(0)} />
              <ReportStat label="Avg Response" value={`${report.avg_response_time}s`} />
            </div>

            {/* KYC data */}
            {report.kyc_data && Object.values(report.kyc_data).some(Boolean) && (
              <div className="mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Collected KYC Data (Simulated)</h3>
                <div className="bg-slate-900/60 rounded-xl p-3 space-y-1.5">
                  {Object.entries(report.kyc_data).map(([key, val]) =>
                    val ? (
                      <div key={key} className="flex gap-2 text-xs">
                        <span className="text-slate-500 w-32 shrink-0 capitalize">{key.replace(/_/g, ' ')}:</span>
                        <span className="text-slate-300">{val}</span>
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            )}

            <p className="text-[10px] text-slate-700 text-center">
              Generated {new Date(report.generated_at).toLocaleString()}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function ReportStat({ label, value }) {
  return (
    <div className="bg-slate-800/40 rounded-xl p-3">
      <p className="text-[10px] text-slate-500 mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-slate-200 capitalize">{value ?? '—'}</p>
    </div>
  )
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
    converted: '✅ Sale Converted',
    not_converted: '❌ Not Converted',
    follow_up: '🔄 Follow-up Required',
  }
  return map[outcome] || (outcome ? `Outcome: ${outcome}` : '⏳ Pending')
}

function formatDuration(secs) {
  if (!secs) return '0s'
  const m = Math.floor(secs / 60)
  const s = Math.floor(secs % 60)
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}
