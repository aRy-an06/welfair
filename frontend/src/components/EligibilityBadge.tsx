import React from 'react'
import { AlertCircle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react'
import type { EligibilityStatus } from '../types/welfair'

export const EligibilityBadge: React.FC<{ status: EligibilityStatus }> = ({ status }) => {
  if (status === 'Eligible based on available information') {
    return (
      <span className="wf-status-eligible inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Eligible
      </span>
    )
  }
  if (status === 'Potentially eligible') {
    return (
      <span className="wf-status-potential inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/30">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Potentially eligible
      </span>
    )
  }
  if (status === 'Not eligible based on available information') {
    return (
      <span className="wf-status-ineligible inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/30">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        Not eligible
      </span>
    )
  }
  return (
    <span className="wf-status-info inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--wf-pill-bg)] text-[var(--wf-muted)] border border-[var(--wf-border)]">
      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
      Needs info
    </span>
  )
}
