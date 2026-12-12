import React, { useState } from 'react'
import { CheckCircle2, Download, ShieldCheck, Smartphone, Trash2 } from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { usePwaInstall } from '../hooks/usePwaInstall'

export const SettingsPage: React.FC = () => {
  const { resetAllData, isOnline } = useApp()
  const { canPromptInstall, isInstalled, promptInstall } = usePwaInstall()
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearedMsg, setClearedMsg] = useState(false)

  const handleClear = async () => {
    await resetAllData()
    setConfirmClear(false)
    setClearedMsg(true)
    setTimeout(() => setClearedMsg(false), 3000)
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--wf-text)] tracking-tight">
          Privacy &amp; Settings
        </h1>
        <p className="text-xs sm:text-sm text-[var(--wf-muted)] mt-1">PWA installation and local data controls.</p>
      </div>

      {/* PWA Install */}
      <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-base text-[var(--wf-text)]">
            <Smartphone className="w-5 h-5 text-[var(--wf-text)]" />
            <span>Install WelFair (PWA)</span>
          </div>
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
              isOnline ? 'wf-status-eligible' : 'wf-status-potential'
            }`}
          >
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>

        {isInstalled ? (
          <div className="wf-status-eligible border flex items-center gap-2 text-xs font-bold px-3.5 py-2.5 rounded-lg">
            <CheckCircle2 className="w-4 h-4" />
            <span>Installed in standalone mode.</span>
          </div>
        ) : canPromptInstall ? (
          <button
            onClick={promptInstall}
            className="inline-flex items-center gap-2 bg-[var(--wf-cta-bg)] hover:bg-[var(--wf-cta-hover)] text-[var(--wf-cta-text)] text-sm font-bold px-4 py-2.5 rounded-lg wf-btn-press"
          >
            <Download className="w-4 h-4" />
            <span>Install Now</span>
          </button>
        ) : (
          <div className="text-xs text-[var(--wf-muted)] space-y-1 bg-[var(--wf-surface-inset)]/55 p-3.5 rounded-lg border border-[var(--wf-border)]">
            <p className="font-bold text-[var(--wf-text)]">Manual Install:</p>
            <p>• Android Chrome: Menu (⋮) → Add to Home screen</p>
            <p>• iOS Safari: Share → Add to Home Screen</p>
            <p>• Desktop: Click install icon in address bar</p>
          </div>
        )}
      </div>

      {/* Privacy */}
      <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-base text-[var(--wf-text)]">
          <ShieldCheck className="w-5 h-5 text-[var(--wf-text)]" />
          <span>Privacy Guarantees</span>
        </div>
        <ul className="list-disc pl-5 text-xs sm:text-sm text-[var(--wf-muted)] space-y-1.5">
          <li>Profile, roadmaps, and documents stay locally in IndexedDB.</li>
          <li>No Aadhaar numbers, bank passwords, or OTPs collected.</li>
          <li>OCR runs locally in-browser with zero external file uploads.</li>
        </ul>
      </div>

      {/* Delete All Data */}
      <div className="bg-[var(--wf-surface)] border border-rose-400/30 rounded-xl p-5 space-y-3">
        <div className="font-bold text-base text-[var(--wf-text)]">Clear Local Data</div>
        <p className="text-xs sm:text-sm text-[var(--wf-muted)]">
          Remove local profile, saved schemes, roadmaps, and document checklists.
        </p>
        {!confirmClear ? (
          <button
            onClick={() => setConfirmClear(true)}
            className="wf-status-ineligible border inline-flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-lg wf-btn-press"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear All Local Data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={handleClear}
              className="bg-rose-600 text-white text-xs font-bold px-4 py-2.5 rounded-lg wf-btn-press"
            >
              Confirm Delete Everything
            </button>
            <button
              onClick={() => setConfirmClear(false)}
              className="text-xs font-semibold text-[var(--wf-muted)] px-3 py-2"
            >
              Cancel
            </button>
          </div>
        )}
        {clearedMsg && <p className="text-xs font-bold text-[var(--wf-text)]">Local data cleared.</p>}
      </div>
    </div>
  )
}
