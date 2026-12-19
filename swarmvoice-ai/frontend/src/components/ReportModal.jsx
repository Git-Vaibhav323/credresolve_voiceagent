import { motion, AnimatePresence } from 'framer-motion'
import { X, FileText, Download } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

export function ReportModal({ open, onClose }) {
  const { state }  = useSimulation()
  const { report } = state
  if (!report) return null

  function downloadReport() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = Object.assign(document.createElement('a'), { href: url, download: `swarmvoice_report_${report.session_id?.slice(0,8)}.json` })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 20 }}
            animate={{ scale: 1,    opacity: 1, y: 0  }}
            exit={{   scale: 0.92, opacity: 0, y: 20 }}
            onClick={e => e.stopPropagation()}
            className="card p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-400" />
                <h2 className="text-base font-semibold text-slate-100">Conversation Report</h2>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={downloadReport} title="Download JSON"
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
                  <Download className="w-4 h-4" />
                </button>
                <button onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Outcome */}
            <div className={`text-center py-3 rounded-xl mb-5 text-sm font-semibold border ${outcomeCls(report.sales_outcome)}`}>
              {outcomeLbl(report.sales_outcome)}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-2.5 mb-5">
              {[
                ['Total Turns',   report.total_turns],
                ['Duration',      fmtDur(report.duration_seconds)],
                ['Persona',       report.persona],
                ['Product',       report.product?.replace(/_/g,' ')],
                ['Language',      report.language],
                ['Stage Reached', report.sales_stage_reached?.replace(/_/g,' ')],
                ['Objections',    report.objections_raised],
                ['KYC Complete',  `${report.kyc_completion_pct ?? 0}%`],
                ['Quality Score', report.conversation_quality?.toFixed(0)],
                ['Avg Response',  `${report.avg_response_time ?? 0}s`],
              ].map(([lbl, val]) => (
                <div key={lbl} className="bg-slate-900/60 rounded-xl p-3 border border-slate-800/50">
                  <p className="text-[10px] text-slate-500 mb-1 uppercase tracking-wide">{lbl}</p>
                  <p className="text-sm font-semibold text-slate-200 capitalize">{val ?? '—'}</p>
                </div>
              ))}
            </div>

            {/* KYC data */}
            {report.kyc_data && Object.values(report.kyc_data).some(Boolean) && (
              <div className="mb-4">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Collected KYC Data (Simulated)
                </h3>
                <div className="bg-slate-900/60 rounded-xl p-3 space-y-2 border border-slate-800/50">
                  {Object.entries(report.kyc_data).map(([k, v]) =>
                    v ? (
                      <div key={k} className="flex gap-2 text-xs">
                        <span className="text-slate-500 w-36 shrink-0 capitalize">{k.replace(/_/g,' ')}:</span>
                        <span className="text-slate-200 break-words">{v}</span>
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            )}

            <p className="text-[10px] text-slate-700 text-center">
              Generated {report.generated_at ? new Date(report.generated_at).toLocaleString() : '—'}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function outcomeCls(o) {
  return {
    converted:     'bg-emerald-900/30 text-emerald-300 border-emerald-800/40',
    not_converted: 'bg-red-900/30 text-red-300 border-red-800/40',
    follow_up:     'bg-yellow-900/30 text-yellow-300 border-yellow-800/40',
  }[o] || 'bg-slate-800/60 text-slate-400 border-slate-700/50'
}
function outcomeLbl(o) {
  return { converted:'✅ Sale Converted', not_converted:'❌ Not Converted', follow_up:'🔄 Follow-up Required' }[o]
    || (o ? `Outcome: ${o}` : '⏳ Pending')
}
function fmtDur(s) {
  if (!s) return '0s'
  const m = Math.floor(s / 60), sec = Math.floor(s % 60)
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`
}
