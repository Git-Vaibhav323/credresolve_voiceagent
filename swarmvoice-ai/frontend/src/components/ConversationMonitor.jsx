/**
 * ConversationMonitor
 * -------------------
 * Shows live conversation messages and plays each one automatically
 * through the Web Audio API (no "Play Audio" click needed).
 *
 * Audio plays sequentially — each message waits for the previous to finish,
 * exactly like a real phone conversation.
 */

import { useEffect, useRef, createContext, useContext, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Volume2, MessageSquare, Clock } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'
import { useAudioQueue } from '../hooks/useAudioQueue'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// ── Shared audio queue context so App.jsx can call unlockAudio on start ─────
const AudioQueueContext = createContext(null)

export function AudioQueueProvider({ children }) {
  const queue = useAudioQueue()
  return (
    <AudioQueueContext.Provider value={queue}>
      {children}
    </AudioQueueContext.Provider>
  )
}

export function useSharedAudioQueue() {
  return useContext(AudioQueueContext)
}

// ── Main component ────────────────────────────────────────────────────────────
export function ConversationMonitor() {
  const { state }    = useSimulation()
  const { messages } = state
  const bottomRef    = useRef(null)
  const queue        = useSharedAudioQueue()
  const prevLen      = useRef(0)

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  // Enqueue audio for every NEW message that arrives
  useEffect(() => {
    if (!queue) return
    const newMessages = messages.slice(prevLen.current)
    for (const msg of newMessages) {
      if (msg.audio_url) {
        queue.enqueue(`${API_BASE}${msg.audio_url}`)
      }
    }
    prevLen.current = messages.length
  }, [messages, queue])

  // Reset queue when simulation resets
  useEffect(() => {
    if (state.status === 'idle' && queue) {
      queue.clearQueue()
      prevLen.current = 0
    }
  }, [state.status, queue])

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
            <p className="text-sm">Start a simulation to hear the conversation</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const isPlaying = queue?.currentUrl === `${API_BASE}${msg.audio_url}`
              return (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isPlaying={isPlaying}
                />
              )
            })}
          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

// ── Single message bubble ─────────────────────────────────────────────────────
function MessageBubble({ message, isPlaying }) {
  const isSales   = message.agent === 'sales_agent'

  const bg        = isSales ? 'bg-blue-950/50 border-blue-900/40' : 'bg-purple-950/50 border-purple-900/40'
  const nameColor = isSales ? 'text-blue-400' : 'text-purple-400'
  const avatarBg  = isSales ? 'bg-blue-600'   : 'bg-purple-600'
  const agentName = isSales ? 'Sales Agent'    : 'Customer Agent'
  const avatarCh  = isSales ? 'S'              : 'C'

  function ts(raw) {
    if (!raw) return ''
    return new Date(raw).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`fade-up flex gap-3 p-3.5 rounded-xl border transition-all ${bg}
        ${isPlaying ? 'ring-1 ring-emerald-500/40 shadow-sm shadow-emerald-500/10' : ''}`}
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

          {/* Speaking indicator — shown while this message's audio is playing */}
          {isPlaying && (
            <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 ml-1">
              <Volume2 className="w-3 h-3 animate-pulse" />
              <span className="animate-pulse">Speaking…</span>
              {/* Inline mini waveform */}
              <span className="flex items-end gap-[2px] h-3">
                {[0,1,2,3,2,1,0].map((h,i) => (
                  <span
                    key={i}
                    className="waveform-bar inline-block rounded-full bg-emerald-400"
                    style={{ width: 2, height: 4 + h * 2 }}
                  />
                ))}
              </span>
            </span>
          )}
        </div>

        {/* Message text */}
        <p className="text-[13px] text-slate-200 leading-relaxed break-words">{message.text}</p>

      </div>
    </motion.div>
  )
}
