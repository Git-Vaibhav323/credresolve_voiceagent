import { motion } from 'framer-motion'
import { ShieldCheck, CheckCircle2, Circle } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const ICONS = {
  full_name: '👤', date_of_birth: '📅', contact_number: '📱',
  email: '✉️', employment_type: '💼', monthly_income: '💰',
  address: '🏠', preferred_contact: '📞',
}

const DEFAULT_FIELDS = [
  { field_name: 'full_name',        label: 'Full Name',       collected: false },
  { field_name: 'date_of_birth',    label: 'Date of Birth',   collected: false },
  { field_name: 'contact_number',   label: 'Contact Number',  collected: false },
  { field_name: 'email',            label: 'Email Address',   collected: false },
  { field_name: 'employment_type',  label: 'Employment',      collected: false },
  { field_name: 'monthly_income',   label: 'Monthly Income',  collected: false },
  { field_name: 'address',          label: 'Address',         collected: false },
  { field_name: 'preferred_contact',label: 'Pref. Contact',   collected: false },
]

const STATUS_CFG = {
  not_started: { label: 'Not Started', cls: 'bg-slate-800 text-slate-500 border-slate-700/50' },
  in_progress:  { label: 'In Progress', cls: 'bg-yellow-900/40 text-yellow-400 border-yellow-800/40 animate-pulse' },
  complete:     { label: 'Complete',    cls: 'bg-emerald-900/40 text-emerald-400 border-emerald-800/40' },
}

export function KYCPanel() {
  const { state } = useSimulation()
  const { kycFields, kycCompletion, supervisorState } = state
  const kycStatus = supervisorState?.kyc_status || 'not_started'
  const fields    = kycFields.length > 0 ? kycFields : DEFAULT_FIELDS
  const done      = fields.filter(f => f.collected).length
  const cfg       = STATUS_CFG[kycStatus] || STATUS_CFG.not_started

  return (
    <div className="card p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-blue-900/30 pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-sm font-semibold text-slate-200">KYC Progress</span>
        </div>
        <span className={`text-[10px] font-medium px-2.5 py-0.5 rounded-full border ${cfg.cls}`}>
          {cfg.label}
        </span>
      </div>

      {/* Progress bar */}
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-slate-500">{done} / {fields.length} fields</span>
          <span className="font-semibold text-slate-300">{Math.round(kycCompletion)}%</span>
        </div>
        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
            animate={{ width: `${kycCompletion}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Fields */}
      <div className="space-y-1.5">
        {fields.map(f => {
          const icon = ICONS[f.field_name] || '📋'
          return (
            <motion.div
              key={f.field_name}
              layout
              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-all ${
                f.collected
                  ? 'bg-emerald-900/20 border-emerald-800/30'
                  : 'bg-slate-800/30 border-slate-800/40'
              }`}
            >
              <span className="text-sm shrink-0 w-5 text-center">{icon}</span>
              <div className="flex-1 min-w-0">
                <p className={`text-[12px] font-medium leading-none ${f.collected ? 'text-slate-200' : 'text-slate-500'}`}>
                  {f.label}
                </p>
                {f.collected && f.value && (
                  <p className="text-[10px] text-slate-400 mt-0.5 truncate">{f.value}</p>
                )}
              </div>
              {f.collected
                ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                : <Circle className="w-4 h-4 text-slate-700 shrink-0" />}
            </motion.div>
          )
        })}
      </div>

      {/* Disclaimer */}
      <p className="text-[10px] text-slate-700 leading-relaxed bg-slate-800/30 rounded-lg p-2.5 border border-slate-800/50">
        ⚠️ Simulated demo only — no real identity documents collected or verified.
      </p>
    </div>
  )
}
