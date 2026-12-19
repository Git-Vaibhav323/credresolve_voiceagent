import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Volume2, MessageSquare, Clock } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export function ConversationMonitor() {
  const { state }  = useSimulation()
  const { messages } = state
  const bottomRef  = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  return (
    <div className="card flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-blue-900/30 shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="text-sm font-semibold text-slate-200">Conversation</span>
        </div>
        <span className="text-xs text-slate-500">
          {messages.length > 0 ? `${messages.length} messages` : 'No messages yet'}
        </span>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-700">
            <MessageSquare className="w-8 h-8 opacity-20" />
            <p className="text-sm">Start a simulation to see the conversation</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map(msg => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

function MessageBubble({ message }) {
  const isSales   = message.agent === 'sales_agent'
  const [playing, setPlaying] = useState(false)
  const audioRef  = useRef(null)

  const bg        = isSales ? 'bg-blue-950/50 border-blue-900/40'   : 'bg-purple-950/50 border-purple-900/40'
  const nameColor = isSales ? 'text-blue-400'   : 'text-purple-400'
  const avatarBg  = isSales ? 'bg-blue-600'      : 'bg-purple-600'
  const agentName = isSales ? 'Sales Agent'       : 'Customer Agent'
  const avatarCh  = isSales ? 'S'                 : 'C'

  function ts(raw) {
    if (!raw) return ''
    return new Date(raw).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  async function toggleAudio() {
    if (!audioRef.current) return
    if (playing) { audioRef.current.pause(); setPlaying(false) }
    else {
      try { await audioRef.current.play(); setPlaying(true) }
      catch { /* blocked by browser autoplay policy */ }
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`fade-up flex gap-3 p-3.5 rounded-xl border ${bg}`}
    >
      {/* Avatar */}
      <div className={`w-7 h-7 rounded-lg ${avatarBg} flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5`}>
        {avatarCh}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Meta row */}
        <div className="flex items-center gap-2 flex-wrap mb-1.5">
          <span className={`text-xs font-semibold ${nameColor}`}>{agentName}</span>
          <span className="flex items-center gap-1 text-[10px] text-slate-600">
            <Clock className="w-2.5 h-2.5" />
            {ts(message.timestamp)}
          </span>
          {message.turn_number != null && (
            <span className="ml-auto text-[10px] text-slate-700 shrink-0">#{message.turn_number}</span>
          )}
        </div>

        {/* Text */}
        <p className="text-[13px] text-slate-200 leading-relaxed break-words">{message.text}</p>

        {/* Audio */}
        {message.audio_url && (
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={toggleAudio}
              className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                playing
                  ? 'bg-emerald-900/40 border-emerald-700/50 text-emerald-300'
                  : 'bg-slate-800/60 border-slate-700/50 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Volume2 className="w-3 h-3" />
              {playing ? 'Playing…' : 'Play Audio'}
            </button>
            <audio
              ref={audioRef}
              src={`${API_BASE}${message.audio_url}`}
              onEnded={() => setPlaying(false)}
              onError={() => setPlaying(false)}
            />
          </div>
        )}
      </div>
    </motion.div>
  )
}
