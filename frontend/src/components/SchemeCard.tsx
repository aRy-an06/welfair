import React from 'react'
import { ArrowRight, Bookmark, Volume2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'
import { translateTextForSpeech } from '../hooks/useAutoTranslate'
import { useSpeech } from '../hooks/useSpeech'
import type { EligibilityResult, Scheme } from '../types/welfair'
import { EligibilityBadge } from './EligibilityBadge'

interface SchemeCardProps {
  scheme: Scheme
  eligibility?: EligibilityResult
}

export const SchemeCard: React.FC<SchemeCardProps> = ({ scheme, eligibility }) => {
  const navigate = useNavigate()
  const { isSchemeSaved, toggleSaveScheme, language } = useApp()
  const { speak, stopSpeaking, isSpeaking, ttsSupported } = useSpeech(language)
  const saved = isSchemeSaved(scheme.id)

  const handleListen = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isSpeaking) {
      stopSpeaking()
    } else {
      const text = `${scheme.name}. ${scheme.description}. Benefit: ${scheme.benefits[0] || ''}`
      const localized = await translateTextForSpeech(text, language)
      speak(localized)
    }
  }

  const primaryBenefit = scheme.benefits?.[0]

  return (
    <article
      onClick={() => navigate(`/schemes/${scheme.id}`)}
      className="bg-gradient-to-br from-[var(--wf-surface)] to-[var(--wf-surface-alt)] border border-[var(--wf-border)] hover:border-[var(--wf-border-strong)] rounded-xl p-5 wf-card-interactive cursor-pointer flex flex-col justify-between gap-4"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--wf-pill-bg)] text-[var(--wf-pill-text)]">
              {scheme.level}
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--wf-surface-inset)]/80 text-[var(--wf-muted)] border border-[var(--wf-border)]">
              {scheme.category}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {ttsSupported && (
              <button
                type="button"
                onClick={handleListen}
                aria-label="Listen to scheme summary"
                className={`p-1.5 rounded-lg wf-btn-press ${
                  isSpeaking
                    ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)]'
                    : 'text-[var(--wf-muted)] hover:bg-[var(--wf-pill-bg)] hover:text-[var(--wf-text)]'
                }`}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                toggleSaveScheme(scheme)
              }}
              aria-label={saved ? 'Remove saved scheme' : 'Save scheme'}
              className={`p-1.5 rounded-lg wf-btn-press ${
                saved
                  ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)]'
                  : 'text-[var(--wf-muted)] hover:bg-[var(--wf-pill-bg)] hover:text-[var(--wf-text)]'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>

        <div>
          <h3 className="font-bold text-base sm:text-[17px] text-[var(--wf-text)] leading-snug line-clamp-2">
            {scheme.name}
          </h3>
          <p className="text-xs text-[var(--wf-muted)] mt-1 truncate">{scheme.department}</p>
        </div>

        {primaryBenefit && (
          <p className="text-sm text-[var(--wf-text)]/80 line-clamp-2 leading-relaxed">{primaryBenefit}</p>
        )}

        {eligibility && (
          <div className="pt-0.5">
            <EligibilityBadge status={eligibility.status} />
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-[var(--wf-border)] flex items-center justify-between text-xs font-bold text-[var(--wf-text)]">
        <span>View Roadmap</span>
        <ArrowRight className="w-4 h-4 text-[var(--wf-muted)]" />
      </div>
    </article>
  )
}
