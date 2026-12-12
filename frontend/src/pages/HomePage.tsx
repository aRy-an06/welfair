import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BookmarkCheck,
  FileCheck2,
  Mic,
  MicOff,
  Search,
  UserCheck,
  Volume2,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { SchemeCard } from '../components/SchemeCard'
import { useApp } from '../contexts/AppContext'
import { useSpeech } from '../hooks/useSpeech'
import { evaluateEligibility, queryAssistant } from '../services/api'
import type { AssistantQueryResponse, EligibilityResult, LanguageCode } from '../types/welfair'
import { SUPPORTED_LANGUAGES, t } from '../utils/i18n'
import { detectLanguageFromText } from '../utils/languageDetect'

export const HomePage: React.FC = () => {
  const { language, notifyDetectedLanguage, profile, applications, documents } = useApp()
  const navigate = useNavigate()
  const {
    ttsSupported,
    isListening,
    isSpeaking,
    sttError,
    sttUnavailableInBrowser,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useSpeech(language)

  const [voiceText, setVoiceText] = useState('')
  const [detectedLangLabel, setDetectedLangLabel] = useState<string | null>(null)
  const [assistantBusy, setAssistantBusy] = useState(false)
  const [assistantReply, setAssistantReply] = useState<AssistantQueryResponse | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [recommended, setRecommended] = useState<EligibilityResult[]>([])
  const [loadingRecs, setLoadingRecs] = useState(true)

  useEffect(() => {
    let active = true
    setLoadingRecs(true)
    evaluateEligibility(profile)
      .then(({ results }) => {
        if (active) setRecommended(results)
      })
      .finally(() => {
        if (active) setLoadingRecs(false)
      })
    return () => {
      active = false
    }
  }, [profile])

  const topRecommendations = useMemo(() => {
    const source = assistantReply?.results?.length ? assistantReply.results : recommended
    return source
      .filter((r) => r.status !== 'Not eligible based on available information')
      .slice(0, 4)
  }, [assistantReply, recommended])

  const eligibleTotal = useMemo(() => {
    const source = assistantReply?.results?.length ? assistantReply.results : recommended
    return source.filter((r) => r.status === 'Eligible based on available information').length
  }, [assistantReply, recommended])

  const readyDocsCount = documents.filter((d) => d.status === 'Ready').length

  const runAssistantQuery = async (textToQuery: string, forcedLang?: LanguageCode) => {
    if (!textToQuery.trim()) return
    const detected = forcedLang || detectLanguageFromText(textToQuery)
    if (detected !== language) {
      notifyDetectedLanguage(detected)
    }
    const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === detected)
    setDetectedLangLabel(langInfo ? `${langInfo.nativeLabel}` : detected)

    setAssistantBusy(true)
    try {
      const res = await queryAssistant(textToQuery.trim(), detected, profile)
      setAssistantReply(res)
    } finally {
      setAssistantBusy(false)
    }
  }

  const handleAssistantSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    await runAssistantQuery(voiceText)
  }

  const handleMicToggle = () => {
    if (isListening) {
      stopListening()
    } else {
      startListening({
        onInterim: (liveText) => {
          setVoiceText(liveText)
        },
        onTranscript: (transcript, detectedLang) => {
          setVoiceText(transcript)
          void runAssistantQuery(transcript, detectedLang)
        },
      })
    }
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(`/explore?q=${encodeURIComponent(searchQuery.trim())}`)
  }

  return (
    <div className="space-y-8">
      {/* PRIMARY HERO */}
      <section className="bg-gradient-to-br from-[var(--wf-surface)] via-[var(--wf-surface-alt)] to-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-2xl p-6 sm:p-8 space-y-5 wf-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--wf-text)] leading-tight">
              Welfare, matched to you.
            </h1>
            <p className="text-sm text-[var(--wf-muted)]">
              Speak or type your details to check eligibility.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="self-start shrink-0 inline-flex items-center gap-2 bg-[var(--wf-surface-inset)]/80 hover:bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--wf-text)] wf-btn-press"
          >
            <UserCheck className="w-4 h-4 text-[var(--wf-muted)]" />
            <span>
              {profile.profileName.split(' ')[0]}
              {profile.state ? ` · ${profile.state}` : ''}
            </span>
          </button>
        </div>

        {/* Voice + Text Input Bar */}
        <form onSubmit={handleAssistantSubmit} className="space-y-3">
          <div className="bg-[var(--wf-surface-inset)]/90 border border-[var(--wf-border)] focus-within:border-[var(--wf-border-strong)] rounded-xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 overflow-hidden">
            <div className="flex items-center gap-2 flex-1 min-w-0 px-1.5">
              <button
                type="button"
                onClick={handleMicToggle}
                aria-label={isListening ? 'Stop listening' : 'Start voice input'}
                className={`shrink-0 w-10 h-10 rounded-lg flex items-center justify-center wf-btn-press ${
                  isListening
                    ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] wf-mic-active'
                    : 'bg-[var(--wf-surface)] text-[var(--wf-text)] border border-[var(--wf-border)] hover:border-[var(--wf-border-strong)]'
                }`}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <input
                type="text"
                value={voiceText}
                onChange={(e) => setVoiceText(e.target.value)}
                placeholder={isListening ? t(language, 'listening') : 'e.g., 45yo farmer in Karnataka, Rs. 1.5 lakh income'}
                className="flex-1 min-w-0 w-full bg-transparent text-[var(--wf-text)] placeholder-[var(--wf-muted)] py-2.5 text-sm sm:text-base focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={assistantBusy || !voiceText.trim()}
              className="bg-[var(--wf-cta-bg)] hover:bg-[var(--wf-cta-hover)] disabled:opacity-45 text-[var(--wf-cta-text)] font-bold text-sm px-5 py-2.5 rounded-lg flex items-center justify-center gap-2 wf-btn-press shrink-0 whitespace-nowrap"
            >
              <span>{assistantBusy ? 'Checking...' : 'Check Schemes'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" data-no-translate="true">
            {[
              { label: 'EN', text: 'I am a 45-year-old farmer from Karnataka with an annual family income of Rs. 1.5 lakh.' },
              { label: 'हिन्दी', text: 'मैं कर्नाटक का 45 साल का किसान हूँ और मेरी वार्षिक आय 1.5 लाख रुपये है' },
              { label: 'ಕನ್ನಡ', text: 'ನಾನು ಕರ್ನಾಟಕದ 45 ವರ್ಷದ ರೈತ, ನನ್ನ ವಾರ್ಷಿಕ ಆದಾಯ 1.5 ಲಕ್ಷ ರೂಪಾಯಿ' },
              { label: 'मराठी', text: 'मी महाराष्ट्रातील 45 वर्षांचा शेतकरी आहे आणि माझे वार्षिक उत्पन्न 1.5 लाख रुपये आहे' },
            ].map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setVoiceText(sample.text)
                  void runAssistantQuery(sample.text)
                }}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold wf-btn-press ${
                  sttUnavailableInBrowser
                    ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] border-[var(--wf-cta-bg)]'
                    : 'bg-[var(--wf-surface-inset)]/70 text-[var(--wf-muted)] border-[var(--wf-border)] hover:text-[var(--wf-text)] hover:border-[var(--wf-border-strong)]'
                }`}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </form>

        {sttError && (
          <div className="wf-status-potential border text-xs rounded-xl px-4 py-2.5">
            {sttError}
          </div>
        )}

        {detectedLangLabel && !assistantReply && (
          <div className="text-xs text-[var(--wf-muted)]">
            Language: <strong className="text-[var(--wf-text)]">{detectedLangLabel}</strong>
          </div>
        )}

        {assistantReply && (
          <div className="bg-[var(--wf-surface-inset)]/85 border border-[var(--wf-border)] rounded-xl p-4 space-y-2 wf-fade-up">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)]">
                Match Summary
              </span>
              {ttsSupported && (
                <button
                  type="button"
                  onClick={() => (isSpeaking ? stopSpeaking() : speak(assistantReply.summary))}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--wf-text)] bg-[var(--wf-surface)] border border-[var(--wf-border)] hover:border-[var(--wf-border-strong)] px-3 py-1 rounded-lg wf-btn-press"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {isSpeaking ? t(language, 'stopListening') : t(language, 'listenAloud')}
                </button>
              )}
            </div>
            <p className="text-sm leading-relaxed text-[var(--wf-text)]">{assistantReply.summary}</p>
            {assistantReply.missing_questions.length > 0 && (
              <p className="text-xs text-[var(--wf-muted)]">{assistantReply.missing_questions[0]}</p>
            )}
          </div>
        )}
      </section>

      {/* DIRECT SEARCH */}
      <form onSubmit={handleSearchSubmit} className="relative wf-fade-up wf-stagger-1">
        <Search className="w-4 h-4 text-[var(--wf-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t(language, 'searchPlaceholder')}
          className="w-full bg-[var(--wf-surface)] border border-[var(--wf-border)] focus:border-[var(--wf-border-strong)] rounded-xl pl-11 pr-24 py-3 text-sm text-[var(--wf-text)] placeholder-[var(--wf-muted)] focus:outline-none"
        />
        <button
          type="submit"
          className="absolute right-2 top-1/2 -translate-y-1/2 bg-[var(--wf-pill-bg)] hover:opacity-90 text-[var(--wf-text)] text-xs font-bold px-3.5 py-1.5 rounded-lg wf-btn-press"
        >
          Search
        </button>
      </form>

      {/* RECOMMENDED SCHEMES */}
      <section className="space-y-4 wf-fade-up wf-stagger-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              data-no-translate={language === 'en' || language === 'hi' || language === 'kn' ? 'true' : undefined}
              className="text-lg sm:text-xl font-extrabold text-[var(--wf-text)] tracking-tight"
            >
              {t(language, 'recommendedSchemes')}
            </h2>
            {eligibleTotal > 0 && (
              <p className="text-xs text-[var(--wf-muted)] mt-0.5">{eligibleTotal} eligible for your profile</p>
            )}
          </div>
          <button
            onClick={() => navigate('/explore')}
            className="text-xs sm:text-sm font-bold text-[var(--wf-text)] inline-flex items-center gap-1 wf-btn-press"
          >
            <span>Explore all</span>
            <ArrowRight className="w-4 h-4 text-[var(--wf-muted)]" />
          </button>
        </div>

        {loadingRecs ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1].map((idx) => (
              <div key={idx} className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-5 h-40 animate-pulse" />
            ))}
          </div>
        ) : topRecommendations.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {topRecommendations.map((res) => (
              <SchemeCard key={res.scheme_id} scheme={res.scheme} eligibility={res} />
            ))}
          </div>
        ) : (
          <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-6 text-center space-y-2">
            <p className="text-sm text-[var(--wf-muted)]">No direct matches yet.</p>
            <button onClick={() => navigate('/explore')} className="text-xs font-bold text-[var(--wf-text)] underline">
              Browse schemes
            </button>
          </div>
        )}
      </section>

      {/* COMPACT UTILITY BAR */}
      <section className="bg-gradient-to-r from-[var(--wf-surface)] to-[var(--wf-surface-alt)] border border-[var(--wf-border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 wf-fade-up wf-stagger-3">
        <span className="text-xs font-semibold text-[var(--wf-muted)]">Continue your journey</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/applications')}
            className="inline-flex items-center gap-2 bg-[var(--wf-surface-inset)]/80 hover:bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] text-[var(--wf-text)] text-xs font-bold px-3.5 py-2 rounded-lg wf-btn-press"
          >
            <BookmarkCheck className="w-4 h-4 text-[var(--wf-muted)]" />
            <span>Applications</span>
            <span className="tabular-nums">({applications.length})</span>
          </button>
          <button
            onClick={() => navigate('/documents')}
            className="inline-flex items-center gap-2 bg-[var(--wf-surface-inset)]/80 hover:bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] text-[var(--wf-text)] text-xs font-bold px-3.5 py-2 rounded-lg wf-btn-press"
          >
            <FileCheck2 className="w-4 h-4 text-[var(--wf-muted)]" />
            <span>Documents</span>
            <span className="tabular-nums">
              ({readyDocsCount} <span>Ready</span>)
            </span>
          </button>
        </div>
      </section>
    </div>
  )
}
