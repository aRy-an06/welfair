import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'
import { evaluateEligibility } from '../services/api'
import type { DocumentReadinessStatus, EligibilityResult } from '../types/welfair'
import { runLocalDocumentOcr } from '../utils/ocr'

const DEFAULT_DOCUMENT_TYPES = [
  'Income Certificate',
  'Caste / Category Certificate',
  'Ration Card (BPL / APL / Antyodaya)',
  'Identity Proof (Aadhaar / Voter ID)',
  'Land Ownership Record (RTC / Pahani)',
  'Bank Account Passbook',
  'Age / Birth Certificate',
  'Degree / Diploma Marksheet',
]

function statusBadge(status: DocumentReadinessStatus | 'Missing') {
  switch (status) {
    case 'Ready':
      return 'wf-status-eligible border'
    case 'Potentially Expired':
      return 'wf-status-ineligible border'
    case 'Unable to Read':
      return 'wf-status-info border'
    case 'Manual Verification Required':
      return 'wf-status-potential border'
    default:
      return 'wf-status-info border'
  }
}

export const DocumentsPage: React.FC = () => {
  const { profile, documents, addDocumentRecord, updateDocumentStatus, deleteDocumentRecord } = useApp()
  const [searchParams] = useSearchParams()
  const requestedType = searchParams.get('type')

  const [selectedType, setSelectedType] = useState(requestedType || DEFAULT_DOCUMENT_TYPES[0])
  const [processing, setProcessing] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [eligibleSchemes, setEligibleSchemes] = useState<EligibilityResult[]>([])

  useEffect(() => {
    if (requestedType) setSelectedType(requestedType)
  }, [requestedType])

  useEffect(() => {
    evaluateEligibility(profile).then(({ results }) => {
      setEligibleSchemes(
        results.filter(
          (r) =>
            r.status === 'Eligible based on available information' ||
            r.status === 'Potentially eligible'
        )
      )
    })
  }, [profile])

  const documentTypeOptions = useMemo(() => {
    const set = new Set(DEFAULT_DOCUMENT_TYPES)
    if (requestedType) set.add(requestedType)
    for (const r of eligibleSchemes.slice(0, 5)) {
      for (const d of r.scheme.required_documents) {
        set.add(d.name)
      }
    }
    return Array.from(set)
  }, [eligibleSchemes, requestedType])

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setErrorMsg(null)
    setProcessing(true)
    setOcrProgress(0)

    try {
      const result = await runLocalDocumentOcr(file, selectedType, setOcrProgress)
      await addDocumentRecord({
        docType: selectedType,
        fileName: file.name,
        status: result.status,
        extractedText: result.extractedText,
        detectedDates: result.detectedDates,
        expiryNote: result.expiryNote,
        uploadedAt: new Date().toISOString(),
      })
    } catch {
      setErrorMsg('Could not process file locally.')
    } finally {
      setProcessing(false)
      e.target.value = ''
    }
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--wf-text)] tracking-tight">
          Document Readiness
        </h1>
        <p className="text-xs sm:text-sm text-[var(--wf-muted)] mt-1">
          Stage 2 verification for schemes you qualify for.
        </p>
      </div>

      {/* Concise Local Processing Disclaimer */}
      <div className="wf-status-potential border rounded-xl p-4 flex items-start gap-3 text-xs">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          <strong>Local OCR only:</strong> Files stay in your browser and are never uploaded externally. Not an official authentication system.
        </p>
      </div>

      {/* Upload & OCR */}
      <div className="bg-gradient-to-br from-[var(--wf-surface)] to-[var(--wf-surface-alt)] border border-[var(--wf-border)] rounded-xl p-5 space-y-4">
        <h2 className="font-bold text-base text-[var(--wf-text)]">Scan Document</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
              Document Type
            </label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm bg-[var(--wf-surface-inset)] text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
            >
              {documentTypeOptions.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
          </div>

          <label className="w-full cursor-pointer bg-[var(--wf-cta-bg)] hover:bg-[var(--wf-cta-hover)] text-[var(--wf-cta-text)] font-bold text-sm py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 wf-btn-press">
            <Upload className="w-4 h-4" />
            <span>{processing ? `Scanning (${ocrProgress}%)...` : 'Upload Image / Text'}</span>
            <input
              type="file"
              accept="image/*,.txt"
              disabled={processing}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {errorMsg && (
          <div className="wf-status-ineligible border text-xs font-semibold px-3.5 py-2 rounded-lg">{errorMsg}</div>
        )}
      </div>

      {/* Grouped Required Documents for Eligible Schemes */}
      {eligibleSchemes.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-bold text-base text-[var(--wf-text)]">
            Needed for Eligible Schemes ({eligibleSchemes.length})
          </h2>
          <div className="space-y-3">
            {eligibleSchemes.slice(0, 3).map((res) => (
              <div key={res.scheme_id} className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--wf-border)] pb-2">
                  <span className="font-bold text-sm text-[var(--wf-text)]">{res.scheme.short_name}</span>
                  <span className="text-[11px] font-medium text-[var(--wf-muted)]">{res.status}</span>
                </div>
                <div className="space-y-2">
                  {res.scheme.required_documents.map((reqDoc, i) => {
                    const matched = documents.find(
                      (d) =>
                        d.docType.toLowerCase().includes(reqDoc.name.split('(')[0].trim().toLowerCase()) ||
                        reqDoc.name.toLowerCase().includes(d.docType.toLowerCase())
                    )
                    const st = matched ? matched.status : 'Missing'
                    return (
                      <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--wf-text)]/85">{reqDoc.name}</span>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${statusBadge(st)}`}>{st}</span>
                          {st !== 'Ready' && (
                            <button
                              type="button"
                              onClick={() => setSelectedType(reqDoc.name)}
                              className="text-[var(--wf-text)] font-bold underline"
                            >
                              Select
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Checklist */}
      <section className="space-y-3">
        <h2 className="font-bold text-base text-[var(--wf-text)]">Local Checklist ({documents.length})</h2>
        {documents.length === 0 ? (
          <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-5 text-sm text-[var(--wf-muted)]">
            No scanned documents yet.
          </div>
        ) : (
          documents.map((doc) => (
            <div key={doc.id} className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <FileText className="w-5 h-5 text-[var(--wf-text)] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-sm text-[var(--wf-text)]">{doc.docType}</div>
                    <div className="text-xs text-[var(--wf-muted)]">{doc.fileName}</div>
                  </div>
                </div>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded ${statusBadge(doc.status)}`}>
                  {doc.status}
                </span>
              </div>

              <div className="text-xs text-[var(--wf-text)]/80 bg-[var(--wf-surface-inset)]/55 border border-[var(--wf-border)] rounded-lg p-3 space-y-1">
                <div className="flex items-start gap-1.5">
                  <AlertCircle className="w-4 h-4 text-[var(--wf-muted)] shrink-0 mt-0.5" />
                  <span>{doc.expiryNote}</span>
                </div>
                {doc.extractedText && (
                  <details className="pt-1">
                    <summary className="cursor-pointer font-bold text-[var(--wf-text)]">OCR Text</summary>
                    <pre className="mt-2 whitespace-pre-wrap text-[11px] text-[var(--wf-muted)] bg-[var(--wf-surface-inset)] p-2.5 rounded border border-[var(--wf-border)] max-h-40 overflow-y-auto">
                      {doc.extractedText}
                    </pre>
                  </details>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  {doc.id !== undefined && doc.status !== 'Ready' && (
                    <button
                      onClick={() => updateDocumentStatus(doc.id!, 'Ready')}
                      className="wf-status-eligible border inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg wf-btn-press"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Ready
                    </button>
                  )}
                  {doc.id !== undefined && doc.status === 'Ready' && (
                    <button
                      onClick={() => updateDocumentStatus(doc.id!, 'Manual Verification Required')}
                      className="text-xs font-semibold text-[var(--wf-muted)] hover:text-[var(--wf-text)] underline"
                    >
                      Re-flag
                    </button>
                  )}
                </div>

                {doc.id !== undefined && (
                  <button
                    onClick={() => deleteDocumentRecord(doc.id!)}
                    aria-label="Delete local document"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  )
}
