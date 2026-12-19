import { motion, AnimatePresence } from 'framer-motion'
import { Volume2, Brain, Mic } from 'lucide-react'
import { Waveform } from './ui/Waveform'
import { StatusBadge } from './ui/StatusBadge'
import { ThinkingDots } from './ui/ThinkingDots'

export function AgentCard({ role, name, voice, persona, activity, currentText }) {
  const isSales   = role === 'sales_agent'
  const color     = isSales ? '#3b82f6' : '#8b5cf6'
  const gradFrom  = isSales ? 'from-blue-600'   : 'from-purple-600'
  const gradTo    = isSales ? 'to-cyan-500'      : 'to-pink-500'
  const glowCls   = isSales ? 'agent-active-blue' : 'agent-active-purple'
  const borderAct = isSales ? 'border-blue-500/40' : 'border-purple-500/40'

  const isSpeaking  = activity === 'speaking'
  const isThinking  = activity === 'thinking' || activity === 'generating_tts'
  const isActive    = isSpeaking || isThinking

  return (
    <div
      className={`card flex flex-col gap-3 p-4 transition-all duration-300 ${
        isActive ? `${borderAct} ${glowCls}` : ''
      }`}
    >
      {/* ── Top row ── */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {/* Avatar */}
          <div className="relative shrink-0">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${gradFrom} ${gradTo} flex items-center justify-center text-xl shadow-md`}>
              {isSales ? '🎙️' : '🧑'}
            </div>
            {isActive && (
              <span className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#0f1629] flex items-center justify-center ${
                isSpeaking ? 'bg-emerald-400' : 'bg-yellow-400'
              }`}>
                {isSpeaking
                  ? <Volume2 className="w-2 h-2 text-black" />
                  : <Brain className="w-2 h-2 text-black" />}
              </span>
            )}
          </div>

          {/* Name */}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-100 leading-tight truncate">{name}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Mic className="w-3 h-3 text-slate-600 shrink-0" />
              <span className="text-xs text-slate-500 capitalize truncate">{voice}</span>
              <span className="text-slate-700">·</span>
              <span className="text-xs text-slate-500">{isSales ? '♂' : '♀'}</span>
            </div>
          </div>
        </div>

        <div className="shrink-0">
          <StatusBadge status={activity || 'idle'} />
        </div>
      </div>

      {/* Persona tag */}
      {persona && (
        <div className="flex">
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-slate-400 capitalize truncate max-w-full">
            {persona}
          </span>
        </div>
      )}

      {/* Waveform */}
      <div className="flex justify-center py-1">
        <Waveform active={isSpeaking} color={color} bars={9} />
      </div>

      {/* Current text box */}
      <div className="bg-slate-900/60 rounded-xl border border-slate-800/60 p-3 min-h-[72px] flex items-start">
        <AnimatePresence mode="wait">
          {isThinking && !currentText ? (
            <motion.div
              key="thinking"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-1 text-xs text-slate-500 pt-1"
            >
              <span>Processing</span>
              <ThinkingDots color={color} />
            </motion.div>
          ) : currentText ? (
            <motion.p
              key={currentText.slice(0, 20)}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-[13px] text-slate-300 leading-relaxed line-clamp-4 w-full"
            >
              {currentText}
            </motion.p>
          ) : (
            <motion.p
              key="idle"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-xs text-slate-600 italic pt-1"
            >
              Waiting to respond…
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
