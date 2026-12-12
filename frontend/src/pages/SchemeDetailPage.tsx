import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Globe,
  HelpCircle,
  Lock,
  Upload,
  Volume2,
  XCircle,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { EligibilityBadge } from '../components/EligibilityBadge'
import { useApp } from '../contexts/AppContext'
import { translateTextForSpeech } from '../hooks/useAutoTranslate'
import { useSpeech } from '../hooks/useSpeech'
import { fetchSchemeById } from '../services/api'
import type { Scheme } from '../types/welfair'
import { evaluateSchemeOffline } from '../utils/offlineEligibility'

export const SchemeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const {
    profile,
    language,
    isSchemeSaved,
    toggleSaveScheme,
    applications,
    toggleRoadmapStep,
    documents,
  } = useApp()
  const { speak, stopSpeaking, isSpeaking, ttsSupported } = useSpeech(language)

  const [scheme, setScheme] = useState<Scheme | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    fetchSchemeById(id)
      .then((data) => setScheme(data))
      .finally(() => setLoading(false))
  }, [id])

  const eligibility = useMemo(() => {
    if (!scheme) return null
    return evaluateSchemeOffline(profile, scheme)
  }, [profile, scheme])

  const appProgress = useMemo(
    () => applications.find((a) => a.schemeId === scheme?.id),
    [applications, scheme]
  )
  const completedSteps = new Set(appProgress?.completedSteps ?? [])

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-6 h-40 animate-pulse" />
        <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-6 h-48 animate-pulse" />
      </div>
    )
  }

  if (!scheme || !eligibility) {
    return (
      <div className="max-w-xl mx-auto bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-8 text-center space-y-3">
        <p className="text-base font-bold text-[var(--wf-text)]">Scheme not found</p>
        <button onClick={() => navigate('/explore')} className="text-sm font-bold text-[var(--wf-muted)] hover:text-[var(--wf-text)] underline">
          Back to Explore
        </button>
      </div>
    )
  }

  const saved = isSchemeSaved(scheme.id)
  const totalRoadmapStages = 6
  const isProfileEligible =
    eligibility.status === 'Eligible based on available information' ||
    eligibility.status === 'Potentially eligible'

  const docChecks = scheme.required_documents.map((doc) => {
    const matchedLocal = documents.find(
      (d) =>
        d.docType.toLowerCase().includes(doc.name.split('(')[0].trim().toLowerCase()) ||
        doc.name.toLowerCase().includes(d.docType.toLowerCase())
    )
    const status = matchedLocal ? matchedLocal.status : 'Missing'
    const isInvalid = status === 'Potentially Expired' || status === 'Unable to Read'
    return { doc, matchedLocal, status, isInvalid }
  })
  const readyDocs = docChecks.filter((d) => d.status === 'Ready').length
  const missingDocs = docChecks.filter((d) => d.status === 'Missing').length
  const invalidDocs = docChecks.filter((d) => d.isInvalid).length

  const roadmapStages = [
    {
      num: 1,
      title: 'Step 1: Understand the Scheme',
      body: (
        <div className="space-y-2.5 text-sm text-[var(--wf-text)]/85 leading-relaxed">
          <p>{scheme.description}</p>
          <p>
            <strong className="text-[var(--wf-text)]">Beneficiaries:</strong> {scheme.beneficiary_details}
          </p>
          <div>
            <strong className="text-[var(--wf-text)]">Benefits:</strong>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              {scheme.benefits.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        </div>
      ),
    },
    {
      num: 2,
      title: 'Step 2: Stage 1 — Profile Eligibility',
      body: (
        <div className="space-y-3 text-sm">
          <div className="text-xs text-[var(--wf-muted)] bg-[var(--wf-surface-inset)]/60 border border-[var(--wf-border)] px-3 py-2 rounded-lg">
            Checked from your profile only — no documents required.
          </div>
          <EligibilityBadge status={eligibility.status} />
          {eligibility.satisfied_conditions.length > 0 && (
            <div className="wf-status-eligible border rounded-lg p-3 space-y-1.5">
              <div className="text-xs font-bold">Matched Criteria</div>
              {eligibility.satisfied_conditions.map((c, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{c}</span>
                </div>
              ))}
            </div>
          )}
          {eligibility.missing_information.length > 0 && (
            <div className="wf-status-potential border rounded-lg p-3 space-y-1.5">
              <div className="text-xs font-bold">Missing Profile Info</div>
              {eligibility.missing_information.map((m, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{m}</span>
                </div>
              ))}
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="mt-1 inline-block text-xs font-bold text-[var(--wf-text)] underline"
              >
                Update Profile
              </button>
            </div>
          )}
          {eligibility.failed_conditions.length > 0 && (
            <div className="wf-status-ineligible border rounded-lg p-3 space-y-1.5">
              <div className="text-xs font-bold">Unmet Criteria</div>
              {eligibility.failed_conditions.map((f, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      num: 3,
      title: 'Step 3: Stage 2 — Document Verification',
      body: !isProfileEligible ? (
        <div className="bg-[var(--wf-surface-inset)]/55 border border-[var(--wf-border)] rounded-lg p-4 flex items-start gap-3 text-xs sm:text-sm text-[var(--wf-muted)]">
          <Lock className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <div className="font-bold text-[var(--wf-text)]">
              {eligibility.status === 'Not eligible based on available information'
                ? 'Verification skipped (Not Eligible)'
                : 'Complete Stage 1 first'}
            </div>
            <p>
              {eligibility.status === 'Not eligible based on available information'
                ? 'Your profile does not match this scheme.'
                : 'Add missing profile details to confirm eligibility before checking documents.'}
            </p>
            {eligibility.status === 'Insufficient information' && (
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="text-xs font-bold text-[var(--wf-text)] underline"
              >
                Complete Profile
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="wf-status-eligible border px-2.5 py-1 rounded-md">{readyDocs} Ready</span>
            <span className="wf-status-info border px-2.5 py-1 rounded-md">{missingDocs} Missing</span>
            {invalidDocs > 0 && (
              <span className="wf-status-ineligible border px-2.5 py-1 rounded-md">{invalidDocs} Invalid</span>
            )}
          </div>

          {docChecks.map(({ doc, status, isInvalid }, idx) => (
            <div key={idx} className="bg-[var(--wf-surface-inset)]/55 border border-[var(--wf-border)] rounded-lg p-3.5 text-xs sm:text-sm space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[var(--wf-text)]">{doc.name}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                    status === 'Ready'
                      ? 'wf-status-eligible'
                      : isInvalid
                        ? 'wf-status-ineligible'
                        : status === 'Manual Verification Required'
                          ? 'wf-status-potential'
                          : 'wf-status-info'
                  }`}
                >
                  {status}
                </span>
              </div>
              <p className="text-xs text-[var(--wf-muted)]">{doc.where_to_obtain}</p>
              {(status === 'Missing' || isInvalid) && (
                <button
                  type="button"
                  onClick={() => navigate(`/documents?type=${encodeURIComponent(doc.name)}`)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--wf-text)] hover:underline pt-0.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {isInvalid ? 'Re-upload Document' : 'Upload & Verify'}
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => navigate('/documents')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--wf-text)] underline"
          >
            <FileCheck2 className="w-4 h-4" />
            Open Document Checker
          </button>
        </div>
      ),
    },
    {
      num: 4,
      title: `Step 4: Application Channel (${scheme.application_method})`,
      body: (
        <div className="space-y-3 text-sm text-[var(--wf-text)]/85">
          {scheme.official_url && (
            <div className="flex items-start gap-2.5 bg-[var(--wf-surface-inset)]/55 border border-[var(--wf-border)] p-3.5 rounded-lg">
              <Globe className="w-4 h-4 text-[var(--wf-text)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-xs text-[var(--wf-text)]">Official Portal</div>
                <a
                  href={scheme.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--wf-text)] underline break-all"
                >
                  {scheme.official_url}
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            </div>
          )}
          {scheme.physical_office && (
            <div className="flex items-start gap-2.5 bg-[var(--wf-surface-inset)]/55 border border-[var(--wf-border)] p-3.5 rounded-lg">
              <Building2 className="w-4 h-4 text-[var(--wf-muted)] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-xs text-[var(--wf-text)]">In-Person Office</div>
                <p className="text-xs text-[var(--wf-muted)] mt-0.5">{scheme.physical_office}</p>
              </div>
            </div>
          )}
        </div>
      ),
    },
    {
      num: 5,
      title: 'Step 5: Complete Application',
      body: (
        <div className="space-y-3 text-sm text-[var(--wf-text)]/85">
          <ol className="list-decimal pl-5 space-y-1.5 leading-relaxed">
            {scheme.application_process.map((st, i) => (
              <li key={i}>{st}</li>
            ))}
          </ol>
          {scheme.important_conditions.length > 0 && (
            <div className="wf-status-potential border rounded-lg p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <AlertTriangle className="w-4 h-4" />
                Key Conditions
              </div>
              <ul className="list-disc pl-5 text-xs space-y-0.5">
                {scheme.important_conditions.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ),
    },
    {
      num: 6,
      title: 'Step 6: Tracking & Support',
      body: (
        <div className="space-y-2 text-sm text-[var(--wf-text)]/85">
          {scheme.tracking_info && (
            <p>
              <strong className="text-[var(--wf-text)]">Tracking:</strong> {scheme.tracking_info}
            </p>
          )}
          {scheme.grievance_info && (
            <p>
              <strong className="text-[var(--wf-text)]">Helpline:</strong> {scheme.grievance_info}
            </p>
          )}
          <p className="text-xs text-[var(--wf-muted)] pt-1">
            Verified: {scheme.last_verified} · {scheme.verification_status}
          </p>
        </div>
      ),
    },
  ]

  const readFullRoadmap = async () => {
    if (isSpeaking) {
      stopSpeaking()
    } else {
      const summary = `${scheme.name}. ${scheme.description}. Benefits: ${scheme.benefits.join('. ')}. Application steps: ${scheme.application_process.join('. ')}`
      const localized = await translateTextForSpeech(summary, language)
      speak(localized)
    }
  }

  const progressPct = Math.round((completedSteps.size / totalRoadmapStages) * 100)

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--wf-muted)] hover:text-[var(--wf-text)] wf-btn-press"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Header Card */}
      <div className="bg-gradient-to-br from-[var(--wf-surface)] to-[var(--wf-surface-alt)] border border-[var(--wf-border)] rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-[var(--wf-pill-bg)] text-[var(--wf-pill-text)]">
                {scheme.level}
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-[var(--wf-surface-inset)]/70 text-[var(--wf-muted)] border border-[var(--wf-border)]">
                {scheme.category}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {ttsSupported && (
                <button
                  onClick={readFullRoadmap}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border wf-btn-press ${
                    isSpeaking
                      ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] border-[var(--wf-cta-bg)]'
                      : 'bg-[var(--wf-surface-inset)]/60 text-[var(--wf-text)] border-[var(--wf-border)] hover:border-[var(--wf-border-strong)]'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {isSpeaking ? 'Stop' : 'Listen'}
                </button>
              )}
              <button
                onClick={() => toggleSaveScheme(scheme)}
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border wf-btn-press ${
                  saved
                    ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] border-[var(--wf-cta-bg)]'
                    : 'bg-[var(--wf-surface-inset)]/60 text-[var(--wf-text)] border-[var(--wf-border)] hover:border-[var(--wf-border-strong)]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
                {saved ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--wf-text)] leading-snug">
              {scheme.name}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--wf-muted)] mt-1">{scheme.department}</p>
          </div>
        </div>

        {/* Progress Strip */}
        <div className="p-4 sm:px-6 bg-[var(--wf-surface-inset)]/55 border-t border-[var(--wf-border)]">
          <div className="flex items-center justify-between text-xs font-bold mb-2">
            <span className="text-[var(--wf-muted)]">Roadmap Progress</span>
            <span className="text-[var(--wf-text)]">
              {completedSteps.size}/{totalRoadmapStages} ({progressPct}%)
            </span>
          </div>
          <div className="w-full h-1.5 bg-[var(--wf-pill-bg)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--wf-cta-bg)] rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* 6-Stage Roadmap */}
      <div className="space-y-3.5">
        {roadmapStages.map((stage) => {
          const done = completedSteps.has(stage.num)
          return (
            <div
              key={stage.num}
              className={`bg-[var(--wf-surface)] border rounded-xl p-5 space-y-3 transition-colors ${
                done ? 'border-[var(--wf-border-strong)]' : 'border-[var(--wf-border)]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-bold text-base text-[var(--wf-text)]">{stage.title}</h2>
                <button
                  type="button"
                  onClick={() => toggleRoadmapStep(scheme, stage.num, totalRoadmapStages)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold wf-btn-press ${
                    done
                      ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)]'
                      : 'bg-[var(--wf-surface-inset)]/60 text-[var(--wf-muted)] border border-[var(--wf-border)] hover:text-[var(--wf-text)]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {done ? 'Done' : 'Mark Done'}
                </button>
              </div>
              {stage.body}
            </div>
          )
        })}
      </div>
    </div>
  )
}
