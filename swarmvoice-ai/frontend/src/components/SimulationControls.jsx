import { Pause, Play, Square, RotateCcw, Zap, UserCheck } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const OBJECTIONS = [
  'The interest rate is too high',
  'I am not sure I can afford the EMI',
  'I need to think about it',
  'What about hidden charges?',
  'I already have a loan',
]

const PERSONAS = [
  { id: 'interested', label: 'Switch to Interested' },
  { id: 'hesitant', label: 'Switch to Hesitant' },
  { id: 'price_conscious', label: 'Switch to Price-Conscious' },
]

export function SimulationControls({ onPause, onResume, onStop, onRestart, onInjectObjection, onChangePersona }) {
  const { state } = useSimulation()
  const { status } = state

  const isRunning = status === 'running'
  const isPaused = status === 'paused'
  const isActive = isRunning || isPaused
  const isDone = status === 'completed' || status === 'error'

  return (
    <div className="glass-card rounded-2xl p-4 space-y-3">
      {/* Primary controls */}
      <div className="flex gap-2">
        {isRunning && (
          <CtrlBtn
            onClick={onPause}
            icon={<Pause className="w-4 h-4" />}
            label="Pause"
            variant="yellow"
          />
        )}
        {isPaused && (
          <CtrlBtn
            onClick={onResume}
            icon={<Play className="w-4 h-4" />}
            label="Resume"
            variant="green"
          />
        )}
        {isActive && (
          <CtrlBtn
            onClick={onStop}
            icon={<Square className="w-4 h-4" />}
            label="Stop"
            variant="red"
          />
        )}
        {(isDone || status === 'idle') && (
          <CtrlBtn
            onClick={onRestart}
            icon={<RotateCcw className="w-4 h-4" />}
            label="Restart"
            variant="blue"
            full
          />
        )}
      </div>

      {/* Inject objection */}
      {isActive && (
        <div>
          <p className="text-[10px] text-slate-600 uppercase tracking-wider mb-1.5 flex items-center gap-1">
            <Zap className="w-3 h-3 text-yellow-500" />
            Inject Objection
          </p>
          <div className="flex flex-wrap gap-1.5">
            {OBJECTIONS.map((obj) => (
              <button
                key={obj}
                onClick={() => onInjectObjection(obj)}
                className="text-[10px] px-2 py-1 rounded-lg bg-yellow-900/20 border border-yellow-800/30 text-yellow-300 hover:bg-yellow-900/40 transition-colors"
              >
                {obj}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Change persona */}
      {isActive && (
        <div>
          <p className="text-[10px] text-slate-600 uppercase tracking-wider mb-1.5 flex items-center gap-1">
            <UserCheck className="w-3 h-3 text-purple-400" />
            Change Persona
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                onClick={() => onChangePersona(p.id)}
                className="text-[10px] px-2 py-1 rounded-lg bg-purple-900/20 border border-purple-800/30 text-purple-300 hover:bg-purple-900/40 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function CtrlBtn({ onClick, icon, label, variant, full }) {
  const variantMap = {
    yellow: 'bg-yellow-600/20 border-yellow-600/40 text-yellow-300 hover:bg-yellow-600/30',
    green:  'bg-emerald-600/20 border-emerald-600/40 text-emerald-300 hover:bg-emerald-600/30',
    red:    'bg-red-600/20 border-red-600/40 text-red-300 hover:bg-red-600/30',
    blue:   'bg-blue-600/20 border-blue-600/40 text-blue-300 hover:bg-blue-600/30',
  }
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-all active:scale-95 ${variantMap[variant]} ${full ? 'flex-1' : ''}`}
    >
      {icon}
      {label}
    </button>
  )
}
