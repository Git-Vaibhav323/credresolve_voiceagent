import { Pause, Play, Square, RotateCcw, Zap, UserCheck } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const OBJECTIONS = [
  'Interest rate too high',
  'EMI is not affordable',
  'Need to think about it',
  'What are the hidden charges?',
  'Already have a loan',
]

const PERSONAS = [
  { id: 'interested',      label: '→ Interested' },
  { id: 'hesitant',        label: '→ Hesitant' },
  { id: 'price_conscious', label: '→ Price-Conscious' },
]

export function SimulationControls({ onPause, onResume, onStop, onRestart, onInjectObjection, onChangePersona }) {
  const { state } = useSimulation()
  const { status } = state

  const isRunning = status === 'running'
  const isPaused  = status === 'paused'
  const isActive  = isRunning || isPaused
  const isDone    = status === 'completed' || status === 'error'

  return (
    <div className="card p-4 space-y-4">
      {/* Primary controls */}
      <div className="flex gap-2 flex-wrap">
        {isRunning && <Btn onClick={onPause}   icon={<Pause  className="w-3.5 h-3.5" />} label="Pause"   v="yellow" />}
        {isPaused  && <Btn onClick={onResume}  icon={<Play   className="w-3.5 h-3.5" />} label="Resume"  v="green"  />}
        {isActive  && <Btn onClick={onStop}    icon={<Square className="w-3.5 h-3.5" />} label="Stop"    v="red"    />}
        {(isDone || status === 'idle') && (
          <Btn onClick={onRestart} icon={<RotateCcw className="w-3.5 h-3.5" />} label="New Simulation" v="blue" full />
        )}
      </div>

      {/* Inject objection */}
      {isActive && (
        <div>
          <SectionLabel icon={<Zap className="w-3 h-3 text-yellow-500" />} label="Inject Objection" />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {OBJECTIONS.map(obj => (
              <button
                key={obj}
                onClick={() => onInjectObjection(obj)}
                className="text-[11px] px-2.5 py-1 rounded-lg border
                  bg-yellow-900/15 border-yellow-800/30 text-yellow-300
                  hover:bg-yellow-900/35 transition-colors"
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
          <SectionLabel icon={<UserCheck className="w-3 h-3 text-purple-400" />} label="Swap Persona" />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {PERSONAS.map(p => (
              <button
                key={p.id}
                onClick={() => onChangePersona(p.id)}
                className="text-[11px] px-2.5 py-1 rounded-lg border
                  bg-purple-900/15 border-purple-800/30 text-purple-300
                  hover:bg-purple-900/35 transition-colors"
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

function SectionLabel({ icon, label }) {
  return (
    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 uppercase tracking-widest">
      {icon}
      {label}
    </div>
  )
}

function Btn({ onClick, icon, label, v, full }) {
  const cls = {
    yellow: 'bg-yellow-900/20 border-yellow-700/40 text-yellow-300 hover:bg-yellow-900/40',
    green:  'bg-emerald-900/20 border-emerald-700/40 text-emerald-300 hover:bg-emerald-900/40',
    red:    'bg-red-900/20 border-red-700/40 text-red-300 hover:bg-red-900/40',
    blue:   'bg-blue-900/20 border-blue-700/40 text-blue-300 hover:bg-blue-900/40',
  }
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium
        transition-all active:scale-95 ${cls[v]} ${full ? 'flex-1 w-full' : ''}`}
    >
      {icon}{label}
    </button>
  )
}
