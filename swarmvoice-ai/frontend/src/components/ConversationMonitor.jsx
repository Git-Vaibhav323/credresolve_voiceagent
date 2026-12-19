import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Volume2, VolumeX, MessageSquare, Clock, Loader2 } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// Global: track last played message id so we don't replay on re-renders
let _lastAutoPlayedId = null

export function ConversationMonitor() {
  const { state }    = useSimulation()
  const { messages } = state
  const bottomRef    = useRef(null)

  // Auto-scroll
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
            {messages.map((msg, idx) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isLatest={idx === messages.length - 1}
              />
            ))}
          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

function MessageBubble({ message, isLatest }) {
  const isSales      = message.agent === 'sales_agent'
  const [status, setStatus] = useState('idle') // idle | loading | playing | error
  const audioRef     = useRef(null)
  const hasAudio     = Boolean(message.audio_url)
  const audioSrc     = hasAudio ? `${API_BASE}${message.audio_url}` : null

  const bg        = isSales ? 'bg-blue-950/50 border-blue-900/40' : 'bg-purple-950/50 border-purple-900/40'
  const nameColor = isSales ? 'text-blue-400' : 'text-purple-400'
  const avatarBg  = isSales ? 'bg-blue-600'   : 'bg-purple-600'
  const agentName = isSales ? 'Sales Agent'    : 'Customer Agent'
  const avatarCh  = isSales ? 'S'              : 'C'

  // ── Auto-play the latest message ──────────────────────────────────────────
  useEffect(() => {
    if (!isLatest || !audioSrc) return
    if (_lastAutoPlayedId === message.id) return
    _lastAutoPlayedId = message.id

    const audio = new Audio(audioSrc)
    audioRef.current = audio

    audio.onplay    = () => setStatus('playing')
    audio.onended   = () => setStatus('idle')
    audio.onerror   = () => setStatus('error')

    // Small delay so the browser treats it as a user-interaction context
    // (the user clicked "Start Simulation" which counts as a gesture)
    const timer = setTimeout(() => {
      audio.play().catch(() => {
        // Autoplay blocked — user will see the Play button
        setStatus('idle')
      })
    }, 300)

    return () => clearTimeout(timer)
  }, [isLatest, audioSrc, message.id])

  // ── Manual play / stop ────────────────────────────────────────────────────
  function togglePlay() {
    if (!audioSrc) return
    if (status === 'playing' && audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      setStatus('idle')
      return
    }
    setStatus('loading')
    const audio = new Audio(audioSrc)
    audioRef.current = audio
    audio.oncanplaythrough = () => {
      setStatus('playing')
      audio.play().catch(() => setStatus('error'))
    }
    audio.onended = () => setStatus('idle')
    audio.onerror = () => setStatus('error')
    audio.load()
  }

  function ts(raw) {
    if (!raw) return ''
    return new Date(raw).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  const btnIcon  = { idle: <Volume2 className="w-3 h-3" />, loading: <Loader2 className="w-3 h-3 animate-spin" />, playing: <VolumeX className="w-3 h-3" />, error: <Volume2 className="w-3 h-3" /> }
  const btnLabel = { idle: 'Play', loading: 'Loading…', playing: 'Stop', error: 'Retry' }
  const btnCls   = {
    idle:    'bg-slate-800/60 border-slate-700/50 text-slate-400 hover:text-blue-300 hover:border-blue-700/50',
    loading: 'bg-slate-800/60 border-slate-700/50 text-slate-500 cursor-wait',
    playing: 'bg-emerald-900/40 border-emerald-700/50 text-emerald-300',
    error:   'bg-red-900/30 border-red-700/40 text-red-300',
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`fade-up flex gap-3 p-3.5 rounded-xl border ${bg} ${isLatest ? 'ring-1 ring-blue-500/20' : ''}`}
    >
      {/* Avatar */}
      <div className={`w-7 h-7 rounded-lg ${avatarBg} flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5`}>
        {avatarCh}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Meta */}
        <div className="flex items-center gap-2 flex-wrap mb-1.5">
          <span className={`text-xs font-semibold ${nameColor}`}>{agentName}</span>
          <span className="flex items-center gap-1 text-[10px] text-slate-600">
            <Clock className="w-2.5 h-2.5" />
            {ts(message.timestamp)}
          </span>
          {message.turn_number != null && (
            <span className="ml-auto text-[10px] text-slate-700 shrink-0">#{message.turn_number}</span>
          )}
          {/* Live audio indicator */}
          {status === 'playing' && (
            <span className="flex items-center gap-1 text-[10px] text-emerald-400 animate-pulse ml-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              Speaking
            </span>
          )}
        </div>

        {/* Text */}
        <p className="text-[13px] text-slate-200 leading-relaxed break-words">{message.text}</p>

        {/* Audio controls */}
        {audioSrc && (
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={togglePlay}
              disabled={status === 'loading'}
              className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${btnCls[status]}`}
            >
              {btnIcon[status]}
              {btnLabel[status]}
            </button>
            {status === 'error' && (
              <span className="text-[10px] text-slate-600 italic">
                Click Retry — browser blocked autoplay
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  )
}
