import { useState, useEffect } from 'react'
import { Play, Settings2, User, Package, Globe, Sliders, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react'
import { api } from '../api/client'
import { useSimulation } from '../store/simulationStore'

const LANG_OPTS  = [{ v:'english', l:'English' }, { v:'hindi', l:'Hindi' }, { v:'hinglish', l:'Hinglish' }]
const COMP_OPTS  = [{ v:'simple', l:'Simple' }, { v:'medium', l:'Medium' }, { v:'complex', l:'Complex' }]

export function ConfigPanel({ onStart }) {
  const { state } = useSimulation()
  const [defaults, setDefaults]  = useState(null)
  const [advanced, setAdvanced]  = useState(false)
  const [config,   setConfig]    = useState({
    persona_id: 'hesitant', product_category: 'personal_loan',
    language: 'hinglish', complexity: 'medium',
    max_turns: 20, sales_voice: 'arjun', customer_voice: 'anushka',
  })
  const [loading, setLoading]    = useState(false)
  const [error,   setError]      = useState(null)

  useEffect(() => {
    api.getDefaults().then(setDefaults).catch(() => {})
  }, [])

  const personas = defaults?.personas || [
    { id:'hesitant',           label:'Hesitant Customer' },
    { id:'interested',         label:'Interested Customer' },
    { id:'confused',           label:'Confused Customer' },
    { id:'price_conscious',    label:'Price-Conscious' },
    { id:'uninterested',       label:'Uninterested' },
    { id:'information_seeker', label:'Info-Seeking' },
  ]
  const products = defaults?.products || [
    { id:'personal_loan',   name:'Personal Loan' },
    { id:'credit_card',     name:'Credit Card' },
    { id:'savings_account', name:'Savings Account' },
  ]
  const salesVoices    = defaults?.voices?.sales    || ['arjun','amol','mithun']
  const customerVoices = defaults?.voices?.customer || ['anushka','diya','meera']

  const selPersona = personas.find(p => p.id === config.persona_id)
  const selProduct = products.find(p => p.id === config.product_category)

  const isDisabled = state.status === 'running' || state.status === 'paused' || loading

  async function handleStart() {
    setLoading(true); setError(null)
    try { await onStart(config) }
    catch (e) { setError(e.message) }
    finally   { setLoading(false) }
  }

  function set(key, val) { setConfig(c => ({ ...c, [key]: val })) }

  return (
    <div className="card p-4 space-y-4">
      {/* Panel title */}
      <div className="flex items-center gap-2 border-b border-blue-900/30 pb-3">
        <Settings2 className="w-4 h-4 text-blue-400 shrink-0" />
        <span className="text-sm font-semibold text-slate-200">Configuration</span>
      </div>

      {/* ── Customer Persona ── */}
      <Field icon={<User className="w-3.5 h-3.5" />} label="Customer Persona">
        <div className="grid grid-cols-2 gap-1.5">
          {personas.map(p => (
            <ToggleBtn
              key={p.id}
              active={config.persona_id === p.id}
              onClick={() => set('persona_id', p.id)}
              disabled={isDisabled}
              color="blue"
            >
              {p.label}
            </ToggleBtn>
          ))}
        </div>
      </Field>

      {/* ── Product ── */}
      <Field icon={<Package className="w-3.5 h-3.5" />} label="Product">
        <div className="space-y-1.5">
          {products.map(p => (
            <ToggleBtn
              key={p.id}
              active={config.product_category === p.id}
              onClick={() => set('product_category', p.id)}
              disabled={isDisabled}
              color="purple"
              full
            >
              {p.name}
            </ToggleBtn>
          ))}
        </div>
      </Field>

      {/* ── Language ── */}
      <Field icon={<Globe className="w-3.5 h-3.5" />} label="Language">
        <div className="grid grid-cols-3 gap-1.5">
          {LANG_OPTS.map(o => (
            <ToggleBtn
              key={o.v}
              active={config.language === o.v}
              onClick={() => set('language', o.v)}
              disabled={isDisabled}
              color="cyan"
            >
              {o.l}
            </ToggleBtn>
          ))}
        </div>
      </Field>

      {/* ── Advanced (collapsible) ── */}
      <div>
        <button
          onClick={() => setAdvanced(v => !v)}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors w-full text-left"
        >
          <Sliders className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span className="font-medium">Advanced Settings</span>
          {advanced
            ? <ChevronUp   className="w-3.5 h-3.5 ml-auto" />
            : <ChevronDown className="w-3.5 h-3.5 ml-auto" />}
        </button>

        {advanced && (
          <div className="mt-3 space-y-3">
            {/* Complexity */}
            <div>
              <label className="text-[11px] text-slate-500 mb-1 block uppercase tracking-wide">Complexity</label>
              <div className="grid grid-cols-3 gap-1.5">
                {COMP_OPTS.map(o => (
                  <ToggleBtn
                    key={o.v}
                    active={config.complexity === o.v}
                    onClick={() => set('complexity', o.v)}
                    disabled={isDisabled}
                    color="slate"
                  >
                    {o.l}
                  </ToggleBtn>
                ))}
              </div>
            </div>

            {/* Max turns */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[11px] text-slate-500 uppercase tracking-wide">Max Turns</label>
                <span className="text-xs font-semibold text-blue-300">{config.max_turns}</span>
              </div>
              <input
                type="range" min={5} max={40} step={5}
                value={config.max_turns}
                onChange={e => set('max_turns', +e.target.value)}
                disabled={isDisabled}
                className="w-full h-1.5 rounded-full"
              />
              <div className="flex justify-between text-[10px] text-slate-700 mt-0.5">
                <span>5</span><span>40</span>
              </div>
            </div>

            {/* Voices */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-500 mb-1 block uppercase tracking-wide">Sales Voice ♂</label>
                <select
                  value={config.sales_voice}
                  onChange={e => set('sales_voice', e.target.value)}
                  disabled={isDisabled}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 disabled:opacity-50"
                >
                  {salesVoices.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-500 mb-1 block uppercase tracking-wide">Customer Voice ♀</label>
                <select
                  value={config.customer_voice}
                  onChange={e => set('customer_voice', e.target.value)}
                  disabled={isDisabled}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-purple-500 disabled:opacity-50"
                >
                  {customerVoices.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Summary strip ── */}
      <div className="bg-slate-900/60 rounded-xl border border-slate-800/50 px-3 py-2.5 space-y-1">
        <SumRow label="Persona"  val={selPersona?.label} />
        <SumRow label="Product"  val={selProduct?.name} />
        <SumRow label="Language" val={config.language} />
        <SumRow label="Voices"   val={`${config.sales_voice} ♂ / ${config.customer_voice} ♀`} />
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-950/40 border border-red-800/40 rounded-xl">
          <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
          <p className="text-xs text-red-300 leading-snug">{error}</p>
        </div>
      )}

      {/* ── Start button ── */}
      <button
        onClick={handleStart}
        disabled={isDisabled}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white
          bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500
          disabled:opacity-40 disabled:cursor-not-allowed transition-all
          shadow-lg shadow-blue-600/25 active:scale-[0.98]"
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

/* ── helpers ── */
function Field({ icon, label, children }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
        <span className="text-blue-400">{icon}</span>
        {label}
      </div>
      {children}
    </div>
  )
}

function SumRow({ label, val }) {
  return (
    <div className="flex gap-2 text-xs">
      <span className="text-slate-600 w-16 shrink-0">{label}</span>
      <span className="text-slate-300 font-medium capitalize truncate">{val || '—'}</span>
    </div>
  )
}

function ToggleBtn({ active, onClick, disabled, color, children, full }) {
  const activeMap = {
    blue:   'bg-blue-600/25 border-blue-500/60 text-blue-200',
    purple: 'bg-purple-600/25 border-purple-500/60 text-purple-200',
    cyan:   'bg-cyan-600/25 border-cyan-500/60 text-cyan-200',
    slate:  'bg-slate-600/40 border-slate-500/60 text-slate-100',
  }
  const inactiveClass = 'bg-slate-800/60 border-transparent text-slate-500 hover:border-slate-600 hover:text-slate-300'
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`text-xs text-left px-2.5 py-2 rounded-lg border transition-all leading-tight
        disabled:opacity-40 disabled:cursor-not-allowed active:scale-95
        ${active ? activeMap[color] : inactiveClass}
        ${full ? 'w-full' : ''}`}
    >
      {children}
    </button>
  )
}
