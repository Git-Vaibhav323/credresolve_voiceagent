import { motion, AnimatePresence } from 'framer-motion'
import { Activity } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

export function ActivityMonitor() {
  const { state } = useSimulation()
  const { activityLog } = state

  return (
    <div className="card flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-blue-900/30 shrink-0">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-yellow-400 shrink-0" />
          <span className="text-sm font-semibold text-slate-200">Activity Log</span>
        </div>
        <span className="text-[11px] text-slate-600">{activityLog.length} events</span>
      </div>

      {/* Log entries */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {activityLog.length === 0 ? (
          <p className="text-xs text-slate-700 text-center pt-5">No events yet</p>
        ) : (
          <AnimatePresence initial={false}>
            {activityLog.map(entry => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="slide-in flex items-start gap-2 py-1.5 px-2 rounded-lg hover:bg-slate-800/40 transition-colors"
              >
                <span className="text-sm shrink-0 mt-0.5 leading-none">{entry.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] text-slate-300 leading-snug break-words">{entry.text}</p>
                  <p className="text-[10px] text-slate-600 mt-0.5">{entry.time}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}
