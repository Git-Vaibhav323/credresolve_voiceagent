import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Volume2, MessageSquare, Clock } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export function ConversationMonitor() {
  const { state } = useSimulation()
  const { messages } = state
  const bottomRef = useRef(null)

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  if (messages.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-5 h-full flex flex-col">
        <SectionHeader />
        <div className="flex-1 flex flex-col items-center justify-center text-slate-600 gap-3">
          <MessageSquare className="w-10 h-10 opacity-30" />
          <p className="text-sm">Conversation will appear here</p>
          <p className="text-xs text-slate-700">Start a simulation to begin</p>
        </div>
      </div>
    )
  }

  return (
    <div className="glass-card rounded-2xl p-5 h-full flex flex-col">
      <SectionHeader count={messages.length} />

      <div className="flex-1 overflow-y-auto space-y-3 mt-4 pr-1">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

function SectionHeader({ count }) {
  return (
    <div className="flex items-center justify-between pb-3 border-b border-[#1e2d4a]">
      <div className="flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-cyan-400" />
        <h2 className="text-sm font-semibold text-slate-200">Conversation Monitor</h2>
      </div>
      {count > 0 && (
        <span className="text-xs text-slate-500">{count} messages</span>
      )}
    </div>
  )
}

function MessageBubble({ message }) {
  const isSales = message.agent === 'sales_agent'
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef(null)

  const bgColor = isSales ? 'bg-blue-900/20 border-blue-800/30' : 'bg-purple-900/20 border-purple-800/30'
  const nameColor = isSales ? 'text-blue-400' : 'text-purple-400'
  const avatarBg = isSales ? 'bg-blue-600' : 'bg-purple-600'
  const agentName = isSales ? 'Sales Agent' : 'Customer Agent'
  const avatarChar = isSales ? 'S' : 'C'

  function formatTime(ts) {
    if (!ts) return ''
    const d = new Date(ts)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  async function playAudio() {
    if (!message.audio_url) return
    if (audioRef.current) {
      if (playing) {
        audioRef.current.pause()
        setPlaying(false)
      } else {
        try {
          await audioRef.current.play()
          setPlaying(true)
        } catch (e) {
          console.warn('Audio playback failed:', e)
        }
      }
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`message-bubble flex gap-3 p-3.5 rounded-xl border ${bgColor}`}
    >
      {/* Avatar */}
      <div className={`w-7 h-7 rounded-lg ${avatarBg} flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5`}>
        {avatarChar}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-xs font-semibold ${nameColor}`}>{agentName}</span>
          <span className="text-[10px] text-slate-600 flex items-center gap-1">
            <Clock className="w-2.5 h-2.5" />
            {formatTime(message.timestamp)}
          </span>
          {message.turn_number && (
            <span className="ml-auto text-[10px] text-slate-700">#{message.turn_number}</span>
          )}
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{message.text}</p>

        {/* Audio playback */}
        {message.audio_url && (
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={playAudio}
              className={`flex items-center gap-1.5 text-[10px] px-2 py-1 rounded-md transition-colors ${
                playing
                  ? 'bg-emerald-700/40 text-emerald-300'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Volume2 className="w-3 h-3" />
              {playing ? 'Playing…' : 'Play Audio'}
            </button>
            {message.duration_seconds && (
              <span className="text-[10px] text-slate-700">{message.duration_seconds.toFixed(1)}s</span>
            )}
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
