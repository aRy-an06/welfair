import Tesseract from 'tesseract.js'
import type { DocumentReadinessStatus } from '../types/welfair'

export interface OcrExtractionResult {
  status: DocumentReadinessStatus
  extractedText: string
  detectedDates: string[]
  expiryNote: string
}

const DATE_REGEX = /\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})\b/g

function parseDateCandidate(raw: string): Date | null {
  const parts = raw.split(/[/-]/).map((p) => Number(p))
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null

  let year: number
  let month: number
  let day: number

  if (parts[0] > 1900) {
    year = parts[0]
    month = parts[1]
    day = parts[2]
  } else {
    day = parts[0]
    month = parts[1]
    year = parts[2] < 100 ? 2000 + parts[2] : parts[2]
  }

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1950 || year > 2100) {
    return null
  }
  const dt = new Date(year, month - 1, day)
  return Number.isNaN(dt.getTime()) ? null : dt
}

export async function runLocalDocumentOcr(
  file: File,
  docType: string,
  onProgress?: (pct: number) => void
): Promise<OcrExtractionResult> {
  // Reject unsupported non-image/non-text files cleanly
  const isImage = file.type.startsWith('image/')
  const isText = file.type === 'text/plain'

  if (!isImage && !isText) {
    return {
      status: 'Manual Verification Required',
      extractedText: '',
      detectedDates: [],
      expiryNote:
        'PDF or non-image files cannot be OCR-scanned directly in this browser. Please review manually or upload a clear photo (JPG/PNG).',
    }
  }

  try {
    let text = ''
    if (isText) {
      text = await file.text()
      onProgress?.(100)
    } else {
      const result = await Tesseract.recognize(file, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            onProgress?.(Math.round(m.progress * 100))
          }
        },
      })
      text = result.data.text || ''
    }

    const cleaned = text.trim()
    if (cleaned.length < 12) {
      return {
        status: 'Unable to Read',
        extractedText: cleaned,
        detectedDates: [],
        expiryNote: 'OCR could not extract enough readable text. Try a brighter, sharper image or mark ready manually after checking.',
      }
    }

    const matches = Array.from(new Set(cleaned.match(DATE_REGEX) || []))
    const now = new Date()
    let hasExpiredDate = false
    const lower = cleaned.toLowerCase()
    const mentionsExpiry = /valid\s*(?:upto|until|till)|expir|validity/.test(lower)

    if (mentionsExpiry) {
      for (const m of matches) {
        const dt = parseDateCandidate(m)
        if (dt && dt < now) {
          hasExpiredDate = true
          break
        }
      }
    }

    if (hasExpiredDate) {
      return {
        status: 'Potentially Expired',
        extractedText: cleaned,
        detectedDates: matches,
        expiryNote: `An identifiable validity/expiry date appears to have passed (${matches.join(', ')}). Please verify ${docType} renewal.`,
      }
    }

    return {
      status: 'Manual Verification Required',
      extractedText: cleaned,
      detectedDates: matches,
      expiryNote:
        matches.length > 0
          ? `Extracted text and date(s): ${matches.join(', ')}. Review and mark Ready if accurate.`
          : 'Text extracted locally. Review details and mark Ready; official verification is performed by the government portal.',
    }
  } catch {
    return {
      status: 'Unable to Read',
      extractedText: '',
      detectedDates: [],
      expiryNote: 'Browser OCR encountered an error reading this file. You can still review the document yourself and mark it Ready.',
    }
  }
}
