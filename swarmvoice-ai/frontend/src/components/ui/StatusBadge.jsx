const COLORS = {
  idle:       'bg-slate-700 text-slate-300',
  running:    'bg-emerald-900 text-emerald-300 animate-pulse',
  paused:     'bg-yellow-900 text-yellow-300',
  completed:  'bg-blue-900 text-blue-300',
  error:      'bg-red-900 text-red-300',
  thinking:   'bg-purple-900 text-purple-300',
  speaking:   'bg-blue-900 text-blue-300 animate-pulse',
  listening:  'bg-cyan-900 text-cyan-300',
  generating_tts: 'bg-indigo-900 text-indigo-300',
  processing_asr: 'bg-orange-900 text-orange-300',
}

const LABELS = {
  idle: 'Idle',
  running: 'Running',
  paused: 'Paused',
  completed: 'Completed',
  error: 'Error',
  thinking: 'Thinking…',
  speaking: 'Speaking',
  listening: 'Listening',
  generating_tts: 'Generating TTS',
  processing_asr: 'Processing ASR',
}

export function StatusBadge({ status, label, className = '' }) {
  const cls = COLORS[status] || COLORS.idle
  const text = label || LABELS[status] || status
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cls} ${className}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {text}
    </span>
  )
}
