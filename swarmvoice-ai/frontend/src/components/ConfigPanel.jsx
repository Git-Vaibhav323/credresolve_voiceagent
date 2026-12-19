import { useState, useEffect } from 'react'
import { Play, Settings2, User, Package, Globe, Sliders, AlertTriangle } from 'lucide-react'
import { api } from '../api/client'
import { useSimulation } from '../store/simulationStore'

const LANGUAGE_LABELS = { english: 'English', hindi: 'हिंदी Hindi', hinglish: 'Hinglish (Mix)' }
const COMPLEXITY_LABELS = { simple: 'Simple', medium: 'Medium', complex: 'Complex' }

export function ConfigPanel({ onStart }) {
  const { state } = useSimulation()
  const [defaults, setDefaults] = useState(null)
  const [config, setConfig] = useState({
    persona_id: 'hesitant',
    product_category: 'personal_loan',
    language: 'hinglish',
    complexity: 'medium',
    max_turns: 20,
    sales_voice: 'arjun',
    customer_voice: 'anushka',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.getDefaults()
      .then(setDefaults)
      .catch(() => setDefaults(null))
  }, [])

  const personas = defaults?.personas || [
    { id: 'hesitant', label: 'Hesitant Customer' },
    { id: 'interested', label: 'Interested Customer' },
    { id: 'confused', label: 'Confused Customer' },
    { id: 'price_conscious', label: 'Price-Conscious Customer' },
    { id: 'uninterested', label: 'Uninterested Customer' },
    { id: 'information_seeker', label: 'Information-Seeking Customer' },
  ]

  const products = defaults?.products || [
    { id: 'personal_loan', name: 'Personal Loan' },
    { id: 'credit_card', name: 'Credit Card' },
    { id: 'savings_account', name: 'Savings Account' },
  ]

  const salesVoices = defaults?.voices?.sales || ['arjun', 'amol', 'mithun']
  const customerVoices = defaults?.voices?.customer || ['anushka', 'diya', 'meera']

  const selectedPersona = personas.find(p => p.id === config.persona_id)
  const selectedProduct = products.find(p => p.id === config.product_category)

  async function handleStart() {
    setLoading(true)
    setError(null)
    try {
      await onStart(config)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const isDisabled = state.status === 'running' || state.status === 'paused' || loading

  return (
    <div className="glass-card rounded-2xl p-5 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2 pb-2 border-b border-[#1e2d4a]">
        <Settings2 className="w-4 h-4 text-blue-400" />
        <h2 className="text-sm font-semibold text-slate-200">Simulation Configuration</h2>
      </div>

      {/* Persona */}
      <Section icon={<User className="w-3.5 h-3.5" />} label="Customer Persona">
        <div className="grid grid-cols-2 gap-1.5">
          {personas.map(p => (
            <button
              key={p.id}
              onClick={() => setConfig(c => ({ ...c, persona_id: p.id }))}
              disabled={isDisabled}
              className={`text-left px-3 py-2 rounded-lg text-xs transition-all ${
                config.persona_id === p.id
                  ? 'bg-blue-600/20 border border-blue-500/50 text-blue-300'
                  : 'bg-slate-800/60 border border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-300'
              } disabled:opacity-50`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {selectedPersona?.description && (
          <p className="text-xs text-slate-500 mt-1">{selectedPersona.description}</p>
        )}
      </Section>

      {/* Product */}
      <Section icon={<Package className="w-3.5 h-3.5" />} label="Product Category">
        <div className="grid grid-cols-1 gap-1.5">
          {products.map(p => (
            <button
              key={p.id}
              onClick={() => setConfig(c => ({ ...c, product_category: p.id }))}
              disabled={isDisabled}
              className={`text-left px-3 py-2 rounded-lg text-xs transition-all flex items-center justify-between ${
                config.product_category === p.id
                  ? 'bg-purple-600/20 border border-purple-500/50 text-purple-300'
                  : 'bg-slate-800/60 border border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-300'
              } disabled:opacity-50`}
            >
              <span>{p.name}</span>
              {p.tagline && <span className="text-[10px] text-slate-600 ml-2 truncate">{p.tagline}</span>}
            </button>
          ))}
        </div>
      </Section>

      {/* Language */}
      <Section icon={<Globe className="w-3.5 h-3.5" />} label="Conversation Language">
        <div className="grid grid-cols-3 gap-1.5">
          {Object.entries(LANGUAGE_LABELS).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setConfig(c => ({ ...c, language: val }))}
              disabled={isDisabled}
              className={`px-2 py-2 rounded-lg text-xs text-center transition-all ${
                config.language === val
                  ? 'bg-cyan-600/20 border border-cyan-500/50 text-cyan-300'
                  : 'bg-slate-800/60 border border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-300'
              } disabled:opacity-50`}
            >
              {label}
            </button>
          ))}
        </div>
      </Section>

      {/* Advanced */}
      <Section icon={<Sliders className="w-3.5 h-3.5" />} label="Advanced Settings">
        <div className="space-y-3">
          {/* Complexity */}
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Complexity</label>
            <div className="grid grid-cols-3 gap-1.5">
              {Object.entries(COMPLEXITY_LABELS).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setConfig(c => ({ ...c, complexity: val }))}
                  disabled={isDisabled}
                  className={`px-2 py-1.5 rounded-lg text-xs transition-all ${
                    config.complexity === val
                      ? 'bg-slate-600 text-white'
                      : 'bg-slate-800/60 text-slate-400 hover:bg-slate-700'
                  } disabled:opacity-50`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Max turns */}
          <div>
            <label className="text-xs text-slate-500 mb-1 flex justify-between">
              <span>Max Turns</span>
              <span className="text-slate-300 font-medium">{config.max_turns}</span>
            </label>
            <input
              type="range" min={5} max={40} step={5}
              value={config.max_turns}
              onChange={e => setConfig(c => ({ ...c, max_turns: +e.target.value }))}
              disabled={isDisabled}
              className="w-full accent-blue-500"
            />
          </div>

          {/* Voices */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Sales Voice (Male)</label>
              <select
                value={config.sales_voice}
                onChange={e => setConfig(c => ({ ...c, sales_voice: e.target.value }))}
                disabled={isDisabled}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-blue-500"
              >
                {salesVoices.map(v => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Customer Voice (Female)</label>
              <select
                value={config.customer_voice}
                onChange={e => setConfig(c => ({ ...c, customer_voice: e.target.value }))}
                disabled={isDisabled}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-blue-500"
              >
                {customerVoices.map(v => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Section>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-900/20 border border-red-800/40 rounded-lg">
          <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
          <p className="text-xs text-red-300">{error}</p>
        </div>
      )}

      {/* Summary */}
      <div className="p-3 bg-slate-800/40 rounded-xl border border-slate-700/30 text-xs space-y-1">
        <p className="text-slate-400">
          <span className="text-slate-500">Persona:</span>{' '}
          <span className="text-slate-200">{selectedPersona?.label}</span>
        </p>
        <p className="text-slate-400">
          <span className="text-slate-500">Product:</span>{' '}
          <span className="text-slate-200">{selectedProduct?.name}</span>
        </p>
        <p className="text-slate-400">
          <span className="text-slate-500">Language:</span>{' '}
          <span className="text-slate-200">{LANGUAGE_LABELS[config.language]}</span>
        </p>
        <p className="text-slate-400">
          <span className="text-slate-500">Voices:</span>{' '}
          <span className="text-slate-200">{config.sales_voice} ♂ / {config.customer_voice} ♀</span>
        </p>
      </div>

      {/* Start button */}
      <button
        onClick={handleStart}
        disabled={isDisabled}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm
          bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500
          disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-500/20
          active:scale-95"
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Starting…
          </span>
        ) : (
          <>
            <Play className="w-4 h-4" />
            Start Simulation
          </>
        )}
      </button>
    </div>
  )
}

function Section({ icon, label, children }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
        <span className="text-blue-400">{icon}</span>
        {label}
      </div>
      {children}
    </div>
  )
}
