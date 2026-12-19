/**
 * API client – thin wrappers around fetch for all backend endpoints.
 */
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

export const api = {
  health: () => request('/health'),

  getDefaults: () => request('/config/defaults'),

  startSimulation: (config) =>
    request('/simulation/start', {
      method: 'POST',
      body: JSON.stringify({ config }),
    }),

  pauseSimulation: (id) =>
    request(`/simulation/${id}/pause`, { method: 'POST' }),

  resumeSimulation: (id) =>
    request(`/simulation/${id}/resume`, { method: 'POST' }),

  stopSimulation: (id) =>
    request(`/simulation/${id}/stop`, { method: 'POST' }),

  getStatus: (id) => request(`/simulation/${id}/status`),

  getMessages: (id) => request(`/simulation/${id}/messages`),

  getReport: (id) => request(`/simulation/${id}/report`),

  deleteSimulation: (id) =>
    request(`/simulation/${id}`, { method: 'DELETE' }),

  listSimulations: () => request('/simulations'),

  testTTS: (text, voice, languageCode) =>
    request('/api/speech/tts', {
      method: 'POST',
      body: JSON.stringify({ text, voice, language_code: languageCode }),
    }),

  getSpeechProviders: () => request('/api/speech/providers'),
}
