import { motion, AnimatePresence } from 'framer-motion'
import { Activity } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

export function ActivityMonitor() {
  const { state } = useSimulation()
  const { activityLog } = state

  return (
    <div className="glass-card rounded-2xl p-5 h-full flex flex-col">
      <div className="flex items-center gap-2 pb-3 border-b border-[#1e2d4a] mb-4">
        <Activity className="w-4 h-4 text-yellow-400" />
        <h2 className="text-sm font-semibold text-slate-200">Agent Activity</h2>
        <span className="ml-auto text-xs text-slate-600">{activityLog.length} events</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
        {activityLog.length === 0 ? (
          <p className="text-xs text-slate-600 text-center pt-6">No activity yet</p>
        ) : (
          <AnimatePresence initial={false}>
            {activityLog.map((entry) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                className="activity-item flex items-start gap-2 py-1.5 px-2.5 rounded-lg hover:bg-slate-800/40 group"
              >
                <span className="text-sm shrink-0 mt-0.5">{entry.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-300 leading-snug">{entry.text}</p>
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
