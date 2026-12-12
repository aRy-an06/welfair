import React from 'react'
import { ArrowRight, Globe, Moon, ShieldCheck, Sun, UserCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'
import { SUPPORTED_LANGUAGES, t } from '../utils/i18n'

export const OnboardingPage: React.FC = () => {
  const { theme, toggleTheme, language, setLanguage, completeOnboarding, loadDemoProfile } = useApp()
  const navigate = useNavigate()

  const handleGuest = () => {
    completeOnboarding()
    navigate('/')
  }

  const handleCreateProfile = () => {
    completeOnboarding()
    navigate('/profile')
  }

  const handleTryDemo = async () => {
    await loadDemoProfile(0)
    completeOnboarding()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[var(--wf-bg-start)] via-[var(--wf-bg-mid)] to-[var(--wf-bg-end)] flex flex-col items-center justify-center p-4 sm:p-6 transition-colors duration-300">
      <div className="w-full max-w-2xl bg-gradient-to-b from-[var(--wf-surface)] to-[var(--wf-surface-alt)] border border-[var(--wf-border)] rounded-2xl overflow-hidden wf-fade-up">
        <div className="px-6 py-7 sm:px-8 sm:py-8 border-b border-[var(--wf-border)] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] flex items-center justify-center font-extrabold text-lg">
                W
              </div>
              <span className="font-extrabold text-lg text-[var(--wf-text)] tracking-tight">{t(language, 'appName')}</span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={theme === 'light'}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              data-no-translate="true"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] text-xs font-bold text-[var(--wf-text)] wf-btn-press"
            >
              {theme === 'light' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'light' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--wf-text)] tracking-tight">
            Welfare, matched to you.
          </h1>
          <p className="text-sm text-[var(--wf-muted)]">Check scheme eligibility and prepare documents locally.</p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)]">
              <Globe className="w-4 h-4 text-[var(--wf-text)]" />
              {t(language, 'selectLanguage')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2" data-no-translate="true">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`py-2.5 px-2.5 rounded-lg border text-center wf-btn-press ${
                    language === lang.code
                      ? 'border-[var(--wf-cta-bg)] bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] font-bold'
                      : 'border-[var(--wf-border)] bg-[var(--wf-surface-inset)]/60 text-[var(--wf-muted)] hover:text-[var(--wf-text)]'
                  }`}
                >
                  <div className="text-xs sm:text-sm">{lang.nativeLabel}</div>
                  <div className="text-[10px] opacity-75">{lang.label}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs text-[var(--wf-muted)] bg-[var(--wf-surface-inset)]/60 border border-[var(--wf-border)] rounded-xl p-3.5">
            <ShieldCheck className="w-4 h-4 text-[var(--wf-text)] shrink-0" />
            <span>Private &amp; local-first. No Aadhaar numbers or bank passwords required.</span>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={handleGuest}
              className="w-full py-3.5 px-5 rounded-xl bg-[var(--wf-cta-bg)] hover:bg-[var(--wf-cta-hover)] text-[var(--wf-cta-text)] font-bold text-base flex items-center justify-center gap-2 wf-btn-press"
            >
              <span>{t(language, 'continueGuest')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={handleCreateProfile}
                className="py-3 px-4 rounded-xl border border-[var(--wf-border-strong)] text-[var(--wf-text)] hover:bg-[var(--wf-pill-bg)] font-bold text-sm flex items-center justify-center gap-2 wf-btn-press"
              >
                <UserCheck className="w-4 h-4" />
                {t(language, 'createProfile')}
              </button>
              <button
                onClick={handleTryDemo}
                className="py-3 px-4 rounded-xl border border-[var(--wf-border)] bg-[var(--wf-surface-inset)]/60 hover:bg-[var(--wf-pill-bg)] text-[var(--wf-muted)] hover:text-[var(--wf-text)] font-semibold text-sm wf-btn-press"
              >
                Try Demo Profile
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
