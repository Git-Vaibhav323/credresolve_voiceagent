/**
 * useAudioQueue
 * -------------
 * Manages a sequential audio playback queue using the Web Audio API.
 *
 * WHY Web Audio API instead of <audio> / new Audio():
 *   Browsers block autoplay on HTMLAudioElement unless each .play() is called
 *   inside a user-gesture handler.  Web Audio Context, once unlocked by a
 *   single user gesture (the "Start Simulation" click), can play any number
 *   of subsequent buffers without any further user interaction.
 *
 * Usage:
 *   const { unlockAudio, enqueue, currentlyPlaying } = useAudioQueue()
 *   unlockAudio()   ← call this INSIDE the onClick of "Start Simulation"
 *   enqueue(url)    ← call whenever a new audio_url arrives from WebSocket
 */

import { useRef, useState, useCallback } from 'react'

export function useAudioQueue() {
  const ctxRef        = useRef(null)   // AudioContext (shared, unlocked once)
  const queueRef      = useRef([])     // pending URLs
  const playingRef    = useRef(false)  // is a track currently playing?
  const [currentUrl, setCurrentUrl]   = useState(null)

  // ── Unlock / create AudioContext on first user gesture ───────────────────
  const unlockAudio = useCallback(() => {
    if (ctxRef.current) return
    try {
      ctxRef.current = new (window.AudioContext || window.webkitAudioContext)()
      // Resume in case browser created it in suspended state
      if (ctxRef.current.state === 'suspended') {
        ctxRef.current.resume()
      }
    } catch (e) {
      console.warn('Web Audio API not available:', e)
    }
  }, [])

  // ── Drain the queue sequentially ─────────────────────────────────────────
  const drain = useCallback(async () => {
    if (playingRef.current) return
    if (!ctxRef.current)    return
    if (queueRef.current.length === 0) return

    const url = queueRef.current.shift()
    playingRef.current = true
    setCurrentUrl(url)

    try {
      // Fetch the audio file
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const arrayBuffer = await res.arrayBuffer()

      // Decode using Web Audio (works for both WAV and MP3)
      const audioBuffer = await ctxRef.current.decodeAudioData(arrayBuffer)

      // Play through the context
      const source = ctxRef.current.createBufferSource()
      source.buffer = audioBuffer
      source.connect(ctxRef.current.destination)

      await new Promise((resolve) => {
        source.onended = resolve
        source.start(0)
      })
    } catch (err) {
      console.warn('Audio playback error:', url, err?.message)
    } finally {
      playingRef.current = false
      setCurrentUrl(null)
      // Play next item if any
      drain()
    }
  }, [])

  // ── Public: add a URL to the queue ───────────────────────────────────────
  const enqueue = useCallback((url) => {
    if (!url) return
    queueRef.current.push(url)
    drain()
  }, [drain])

  // ── Public: clear queue (on Stop) ────────────────────────────────────────
  const clearQueue = useCallback(() => {
    queueRef.current = []
  }, [])

  return { unlockAudio, enqueue, clearQueue, currentUrl }
}
