const CFG = {
  idle:           { label: 'Idle',          dot: 'bg-slate-500',   cls: 'bg-slate-900/70 text-slate-400 border-slate-800' },
  running:        { label: 'Running',        dot: 'bg-emerald-400 animate-pulse', cls: 'bg-emerald-900/30 text-emerald-300 border-emerald-800/40' },
  paused:         { label: 'Paused',         dot: 'bg-yellow-400',  cls: 'bg-yellow-900/30 text-yellow-300 border-yellow-800/40' },
  completed:      { label: 'Completed',      dot: 'bg-blue-400',    cls: 'bg-blue-900/30 text-blue-300 border-blue-800/40' },
  error:          { label: 'Error',          dot: 'bg-red-400',     cls: 'bg-red-900/30 text-red-300 border-red-800/40' },
  thinking:       { label: 'Thinking',       dot: 'bg-purple-400 animate-pulse', cls: 'bg-purple-900/30 text-purple-300 border-purple-800/40' },
  speaking:       { label: 'Speaking',       dot: 'bg-blue-400 animate-pulse',   cls: 'bg-blue-900/30 text-blue-300 border-blue-800/40' },
  listening:      { label: 'Listening',      dot: 'bg-cyan-400',    cls: 'bg-cyan-900/30 text-cyan-300 border-cyan-800/40' },
  generating_tts: { label: 'Generating TTS', dot: 'bg-indigo-400 animate-pulse', cls: 'bg-indigo-900/30 text-indigo-300 border-indigo-800/40' },
  processing_asr: { label: 'Processing ASR', dot: 'bg-orange-400 animate-pulse', cls: 'bg-orange-900/30 text-orange-300 border-orange-800/40' },
}

export function StatusBadge({ status, label }) {
  const cfg = CFG[status] || CFG.idle
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      {label || cfg.label}
    </span>
  )
}
