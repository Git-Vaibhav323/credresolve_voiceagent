import { motion, AnimatePresence } from 'framer-motion'
import { Mic, MicOff, Volume2, Brain } from 'lucide-react'
import { Waveform } from './ui/Waveform'
import { StatusBadge } from './ui/StatusBadge'
import { ThinkingDots } from './ui/ThinkingDots'

export function AgentCard({ role, name, voice, persona, activity, currentText }) {
  const isSales = role === 'sales_agent'
  const color = isSales ? '#3b82f6' : '#8b5cf6'
  const gradientFrom = isSales ? 'from-blue-600' : 'from-purple-600'
  const gradientTo = isSales ? 'to-cyan-500' : 'to-pink-500'
  const borderActive = isSales ? 'border-blue-500/50' : 'border-purple-500/50'
  const glowColor = isSales ? 'shadow-blue-500/20' : 'shadow-purple-500/20'

  const isSpeaking = activity === 'speaking'
  const isThinking = activity === 'thinking' || activity === 'generating_tts'
  const isActive = isSpeaking || isThinking

  const avatarEmoji = isSales ? '💼' : '👤'

  return (
    <motion.div
      animate={isActive ? { scale: 1.01 } : { scale: 1 }}
      transition={{ duration: 0.2 }}
      className={`glass-card rounded-2xl p-5 border transition-all duration-300 ${
        isActive ? `${borderActive} shadow-lg ${glowColor}` : 'border-[#1e2d4a]'
      }`}
    >
      {/* Top row */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          {/* Avatar */}
          <div className="relative">
            <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${gradientFrom} ${gradientTo} flex items-center justify-center text-2xl shadow-lg`}>
              {avatarEmoji}
            </div>
            {isActive && (
              <span className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#111827] flex items-center justify-center ${
                isSpeaking ? 'bg-emerald-400' : 'bg-yellow-400'
              }`}>
                {isSpeaking
                  ? <Volume2 className="w-2.5 h-2.5 text-black" />
                  : <Brain className="w-2.5 h-2.5 text-black" />
                }
              </span>
            )}
          </div>

          {/* Name & role */}
          <div>
            <h3 className="font-semibold text-slate-100 text-sm">{name}</h3>
            <p className="text-xs text-slate-500 capitalize">{role.replace(/_/g, ' ')}</p>
          </div>
        </div>

        <StatusBadge status={activity || 'idle'} />
      </div>

      {/* Voice & persona row */}
      <div className="flex items-center gap-3 mb-4 text-xs">
        <div className="flex items-center gap-1.5 text-slate-500">
          <Mic className="w-3 h-3" />
          <span className="capitalize">{voice}</span>
          <span className="text-slate-700">•</span>
          <span>{isSales ? '♂ Male' : '♀ Female'}</span>
        </div>
        {persona && (
          <span className="ml-auto px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px]">
            {persona}
          </span>
        )}
      </div>

      {/* Waveform */}
      <div className="flex items-center justify-center mb-4 h-8">
        <Waveform active={isSpeaking} color={color} bars={12} />
      </div>

      {/* Current text */}
      <div className="min-h-[60px] p-3 bg-slate-900/50 rounded-xl border border-slate-800/50">
        <AnimatePresence mode="wait">
          {isThinking && !currentText ? (
            <motion.div
              key="thinking"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 text-xs text-slate-500"
            >
              <span>Processing</span>
              <ThinkingDots color={color} />
            </motion.div>
          ) : currentText ? (
            <motion.p
              key={currentText.slice(0, 30)}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-xs text-slate-300 leading-relaxed line-clamp-4"
            >
              {currentText}
            </motion.p>
          ) : (
            <motion.p
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-xs text-slate-600 italic"
            >
              Waiting to respond…
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
