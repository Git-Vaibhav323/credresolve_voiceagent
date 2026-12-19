import { motion } from 'framer-motion'
import { ShieldCheck, CheckCircle2, Clock, Circle } from 'lucide-react'
import { useSimulation } from '../store/simulationStore'

const FIELD_ICONS = {
  full_name: '👤',
  date_of_birth: '📅',
  contact_number: '📱',
  email: '✉️',
  employment_type: '💼',
  monthly_income: '💰',
  address: '🏠',
  preferred_contact: '📞',
}

export function KYCPanel() {
  const { state } = useSimulation()
  const { kycFields, kycCompletion, supervisorState } = state

  const kycStatus = supervisorState?.kyc_status || 'not_started'

  // Build field list from store or defaults
  const fields = kycFields.length > 0 ? kycFields : DEFAULT_FIELDS

  const collected = fields.filter(f => f.collected).length
  const total = fields.length

  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#1e2d4a]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-200">KYC Progress</h2>
        </div>
        <KYCStatusBadge status={kycStatus} />
      </div>

      {/* Progress bar */}
      <div>
        <div className="flex justify-between text-xs text-slate-500 mb-1.5">
          <span>{collected} of {total} fields</span>
          <span className="font-semibold text-slate-300">{Math.round(kycCompletion)}%</span>
        </div>
        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500"
            initial={{ width: '0%' }}
            animate={{ width: `${kycCompletion}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Field list */}
      <div className="space-y-2">
        {fields.map((field) => (
          <KYCFieldRow key={field.field_name} field={field} />
        ))}
      </div>

      {/* Disclaimer */}
      <div className="text-[10px] text-slate-600 leading-relaxed bg-slate-800/30 rounded-lg p-2.5 border border-slate-800/50">
        ⚠️ Simulated KYC only. No real Aadhaar, PAN, or identity documents are collected or verified in this demo.
      </div>
    </div>
  )
}

function KYCFieldRow({ field }) {
  const icon = FIELD_ICONS[field.field_name] || '📋'

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      className={`flex items-center gap-3 p-2.5 rounded-xl transition-all ${
        field.collected
          ? 'bg-emerald-900/15 border border-emerald-800/30'
          : 'bg-slate-800/30 border border-slate-800/30'
      }`}
    >
      <span className="text-base w-5 text-center shrink-0">{icon}</span>

      <div className="flex-1 min-w-0">
        <p className={`text-xs font-medium ${field.collected ? 'text-slate-200' : 'text-slate-500'}`}>
          {field.label}
        </p>
        {field.collected && field.value && (
          <p className="text-[10px] text-slate-400 truncate mt-0.5">{field.value}</p>
        )}
      </div>

      <div className="shrink-0">
        {field.collected ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        ) : (
          <Circle className="w-4 h-4 text-slate-700" />
        )}
      </div>
    </motion.div>
  )
}

function KYCStatusBadge({ status }) {
  const map = {
    not_started: { label: 'Not Started', cls: 'bg-slate-800 text-slate-500' },
    in_progress: { label: 'In Progress', cls: 'bg-yellow-900/40 text-yellow-400 animate-pulse' },
    complete: { label: 'Complete', cls: 'bg-emerald-900/40 text-emerald-400' },
  }
  const { label, cls } = map[status] || map.not_started
  return (
    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${cls}`}>
      {label}
    </span>
  )
}

const DEFAULT_FIELDS = [
  { field_name: 'full_name', label: 'Full Name', collected: false },
  { field_name: 'date_of_birth', label: 'Date of Birth', collected: false },
  { field_name: 'contact_number', label: 'Contact Number', collected: false },
  { field_name: 'email', label: 'Email Address', collected: false },
  { field_name: 'employment_type', label: 'Employment Type', collected: false },
  { field_name: 'monthly_income', label: 'Monthly Income', collected: false },
  { field_name: 'address', label: 'Residential Address', collected: false },
  { field_name: 'preferred_contact', label: 'Preferred Contact', collected: false },
]
