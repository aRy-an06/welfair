import { useEffect, useRef } from 'react'
import { API_BASE } from '../services/api'
import type { LanguageCode } from '../types/welfair'
import { detectLanguageFromText } from '../utils/languageDetect'

const CACHE_PREFIX = 'welfair_tr_v4_'
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'INPUT'])
const originalTextMap = new WeakMap<Text, string>()
const translatedTextNodes = new WeakSet<Text>()
const originalPlaceholderMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>()
const translatedPlaceholderEls = new WeakSet<HTMLInputElement | HTMLTextAreaElement>()
const memoryCache = new Map<string, Record<string, string>>()

let backendTranslateCooldownUntil = 0

// Instant offline dictionary for core WelFair UI chrome, filters, statuses, and Stage 1-6 labels
const STATIC_GLOSSARY: Partial<Record<LanguageCode, Record<string, string>>> = {
  hi: {
    'Welfare Discovery & Readiness': 'कल्याण खोज एवं तत्परता',
    'Privacy & Settings': 'गोपनीयता एवं सेटिंग्स',
    'Private & Local-First': 'निजी एवं स्थानीय-प्रथम',
    'Welfare, matched to you.': 'आपके लिए सही सरकारी योजनाएं।',
    'Speak or type your details to check eligibility.': 'पात्रता जांचने के लिए बोलें या अपना विवरण लिखें।',
    'Check Schemes': 'योजनाएं जांचें',
    'Explore all': 'सभी देखें',
    'Explore Schemes': 'योजनाएं खोजें',
    'Continue your journey': 'अपनी प्रक्रिया जारी रखें',
    'View Roadmap': 'रोडमैप देखें',
    'Loading...': 'लोड हो रहा है...',
    All: 'सभी',
    Central: 'केंद्रीय',
    State: 'राज्य',
    'Karnataka State': 'कर्नाटक राज्य',
    'Central & State': 'केंद्र एवं राज्य',
    'All Statuses': 'सभी स्थितियां',
    'Eligible & Potential': 'योग्य एवं संभावित',
    'Eligible Only': 'केवल योग्य',
    Education: 'शिक्षा',
    Healthcare: 'स्वास्थ्य सेवा',
    Agriculture: 'कृषि',
    Housing: 'आवास',
    Employment: 'रोज़गार',
    'Women and Child Welfare': 'महिला एवं बाल कल्याण',
    'Financial Assistance': 'वित्तीय सहायता',
    'Social Security': 'सामाजिक सुरक्षा',
    Eligible: 'पात्र',
    'Potentially Eligible': 'संभावित पात्र',
    'Not Eligible': 'अपात्र',
    'Not eligible': 'अपात्र',
    'Needs More Info': 'अधिक जानकारी आवश्यक',
    'Needs info': 'अधिक जानकारी आवश्यक',
    'Eligible based on available information': 'उपलब्ध जानकारी के आधार पर पात्र',
    'Potentially eligible': 'संभावित रूप से पात्र',
    'Not eligible based on available information': 'उपलब्ध जानकारी के आधार पर अपात्र',
    'Insufficient information': 'अपर्याप्त जानकारी',
    Back: 'वापस',
    Listen: 'सुनें',
    Stop: 'रोकें',
    Saved: 'सहेजा गया',
    Save: 'सहेजें',
    'Roadmap Progress': 'रोडमैप प्रगति',
    Done: 'पूर्ण',
    'Mark Done': 'पूर्ण चिह्नित करें',
    'Step 1: Understand the Scheme': 'चरण 1: योजना को समझें',
    'Step 2: Stage 1 — Profile Eligibility': 'चरण 2: चरण 1 — प्रोफ़ाइल पात्रता',
    'Step 3: Stage 2 — Document Verification': 'चरण 3: चरण 2 — दस्तावेज़ सत्यापन',
    'Step 4: Application Channel (Online)': 'चरण 4: आवेदन माध्यम (ऑनलाइन)',
    'Step 4: Application Channel (Offline)': 'चरण 4: आवेदन माध्यम (ऑफ़लाइन)',
    'Step 4: Application Channel (Both)': 'चरण 4: आवेदन माध्यम (ऑनलाइन और ऑफ़लाइन)',
    'Step 5: Complete Application': 'चरण 5: आवेदन पूरा करें',
    'Step 6: Tracking & Support': 'चरण 6: ट्रैकिंग एवं सहायता',
    'Beneficiaries:': 'लाभार्थी:',
    'Benefits:': 'लाभ:',
    'Matched Criteria': 'पूर्ण मानदंड',
    'Missing Information': 'अपूर्ण जानकारी',
    'Unmet Criteria': 'अपूर्ण शर्तें',
    Ready: 'तैयार',
    Missing: 'अनुपलब्ध',
    'Manual Review': 'मैन्युअल जांच',
    Expired: 'समयसीमा समाप्त',
    Unreadable: 'अपठनीय',
    'Upload & Verify': 'अपलोड और जांचें',
    'Open Document Checker': 'दस्तावेज़ जांचकर्ता खोलें',
    'Official Portal': 'आधिकारिक पोर्टल',
    'In-Person Office': 'कार्यालय में आवेदन',
    'Key Conditions': 'मुख्य शर्तें',
    'Tracking:': 'ट्रैकिंग:',
    'Helpline:': 'हेल्पलाइन:',
    Verified: 'सत्यापित',
    Dark: 'डार्क',
    Light: 'लाइट',
    Applications: 'आवेदन',
    Documents: 'दस्तावेज़',
    schemes: 'योजनाएं',
  },
  kn: {
    'Welfare Discovery & Readiness': 'ಕಲ್ಯಾಣ ಯೋಜನೆಗಳ ಹುಡುಕಾಟ ಮತ್ತು ಸಿದ್ಧತೆ',
    'Privacy & Settings': 'ಗೌಪ್ಯತೆ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    'Private & Local-First': 'ಖಾಸಗಿ ಮತ್ತು ಸ್ಥಳೀಯ-ಮೊದಲು',
    'Welfare, matched to you.': 'ನಿಮಗೆ ಸೂಕ್ತವಾದ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು.',
    'Speak or type your details to check eligibility.': 'ಅರ್ಹತೆ ಪರಿಶೀಲಿಸಲು ಮಾತನಾಡಿ ಅಥವಾ ವಿವರಗಳನ್ನು ಟೈಪ್ ಮಾಡಿ.',
    'Check Schemes': 'ಯೋಜನೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ',
    'Explore all': 'ಎಲ್ಲಾ ನೋಡಿ',
    'Explore Schemes': 'ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ',
    'Continue your journey': 'ನಿಮ್ಮ ಪ್ರಕ್ರಿಯೆಯನ್ನು ಮುಂದುವರಿಸಿ',
    'View Roadmap': 'ಮಾರ್ಗಸೂಚಿ ನೋಡಿ',
    'Loading...': 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    All: 'ಎಲ್ಲಾ',
    Central: 'ಕೇಂದ್ರ',
    State: 'ರಾಜ್ಯ',
    'Karnataka State': 'ಕರ್ನಾಟಕ ರಾಜ್ಯ',
    'Central & State': 'ಕೇಂದ್ರ ಮತ್ತು ರಾಜ್ಯ',
    'All Statuses': 'ಎಲ್ಲಾ ಸ್ಥಿತಿಗಳು',
    'Eligible & Potential': 'ಅರ್ಹ ಮತ್ತು ಸಂಭಾವ್ಯ',
    'Eligible Only': 'ಕೇವಲ ಅರ್ಹ',
    Education: 'ಶಿಕ್ಷಣ',
    Healthcare: 'ಆರೋಗ್ಯ ಸೇವೆ',
    Agriculture: 'ಕೃಷಿ',
    Housing: 'ವಸತಿ',
    Employment: 'ಉದ್ಯೋಗ',
    'Women and Child Welfare': 'ಮಹಿಳಾ ಮತ್ತು ಮಕ್ಕಳ ಕಲ್ಯಾಣ',
    'Financial Assistance': 'ಆರ್ಥಿಕ ನೆರವು',
    'Social Security': 'ಸಾಮಾಜಿಕ ಭದ್ರತೆ',
    Eligible: 'ಅರ್ಹ',
    'Potentially Eligible': 'ಸಂಭಾವ್ಯ ಅರ್ಹ',
    'Not Eligible': 'ಅನರ್ಹ',
    'Not eligible': 'ಅನರ್ಹ',
    'Needs More Info': 'ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಅಗತ್ಯ',
    'Needs info': 'ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಅಗತ್ಯ',
    'Eligible based on available information': 'ಲಭ್ಯವಿರುವ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ ಅರ್ಹ',
    'Potentially eligible': 'ಸಂಭಾವ್ಯವಾಗಿ ಅರ್ಹ',
    'Not eligible based on available information': 'ಲಭ್ಯವಿರುವ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ ಅನರ್ಹ',
    'Insufficient information': 'ಅಪೂರ್ಣ ಮಾಹಿತಿ',
    Back: 'ಹಿಂದೆ',
    Listen: 'ಕೇಳಿ',
    Stop: 'ನಿಲ್ಲಿಸಿ',
    Saved: 'ಉಳಿಸಲಾಗಿದೆ',
    Save: 'ಉಳಿಸಿ',
    'Roadmap Progress': 'ಮಾರ್ಗಸೂಚಿ ಪ್ರಗತಿ',
    Done: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    'Mark Done': 'ಪೂರ್ಣ ಎಂದು ಗುರುತಿಸಿ',
    'Step 1: Understand the Scheme': 'ಹಂತ 1: ಯೋಜನೆಯನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ',
    'Step 2: Stage 1 — Profile Eligibility': 'ಹಂತ 2: ಹಂತ 1 — ಪ್ರೊಫೈಲ್ ಅರ್ಹತೆ',
    'Step 3: Stage 2 — Document Verification': 'ಹಂತ 3: ಹಂತ 2 — ದಾಖಲೆ ಪರಿಶೀಲನೆ',
    'Step 4: Application Channel (Online)': 'ಹಂತ 4: ಅರ್ಜಿ ವಿಧಾನ (ಆನ್‌ಲೈನ್)',
    'Step 4: Application Channel (Offline)': 'ಹಂತ 4: ಅರ್ಜಿ ವಿಧಾನ (ಕಚೇರಿ)',
    'Step 4: Application Channel (Both)': 'ಹಂತ 4: ಅರ್ಜಿ ವಿಧಾನ (ಆನ್‌ಲೈನ್ ಮತ್ತು ಕಚೇರಿ)',
    'Step 5: Complete Application': 'ಹಂತ 5: ಅರ್ಜಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ',
    'Step 6: Tracking & Support': 'ಹಂತ 6: ಟ್ರ್ಯಾಕಿಂಗ್ ಮತ್ತು ಸಹಾಯ',
    'Beneficiaries:': 'ಫಲಾನುಭವಿಗಳು:',
    'Benefits:': 'ಪ್ರಯೋಜನಗಳು:',
    'Matched Criteria': 'ಹೊಂದಾಣಿಕೆಯ ಮಾನದಂಡಗಳು',
    'Missing Information': 'ಲಭ್ಯವಿಲ್ಲದ ಮಾಹಿತಿ',
    'Unmet Criteria': 'ಪೂರೈಸದ ಮಾನದಂಡಗಳು',
    Ready: 'ಸಿದ್ಧ',
    Missing: 'ಲಭ್ಯವಿಲ್ಲ',
    'Manual Review': 'ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆ',
    Expired: 'ಅವಧಿ ಮುಗಿದಿದೆ',
    Unreadable: 'ಓದಲಾಗುತ್ತಿಲ್ಲ',
    'Upload & Verify': 'ಅಪ್‌ಲೋಡ್ ಮತ್ತು ಪರಿಶೀಲಿಸಿ',
    'Open Document Checker': 'ದಾಖಲೆ ಪರಿಶೀಲಕ ತೆರೆಯಿರಿ',
    'Official Portal': 'ಅಧಿಕೃತ ಪೋರ್ಟಲ್',
    'In-Person Office': 'ಕಚೇರಿ ಮೂಲಕ ಅರ್ಜಿ',
    'Key Conditions': 'ಪ್ರಮುಖ ಷರತ್ತುಗಳು',
    'Tracking:': 'ಟ್ರ್ಯಾಕಿಂಗ್:',
    'Helpline:': 'ಸಹಾಯವಾಣಿ:',
    Verified: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
    Dark: 'ಡಾರ್ಕ್',
    Light: 'ಲೈಟ್',
    Applications: 'ಅರ್ಜಿಗಳು',
    Documents: 'ದಾಖಲೆಗಳು',
    schemes: 'ಯೋಜನೆಗಳು',
  },
}

function hydrateAllCachedLanguages() {
  if (typeof localStorage === 'undefined') return
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i)
      if (k && k.startsWith(CACHE_PREFIX)) {
        const lang = k.slice(CACHE_PREFIX.length)
        if (!memoryCache.has(lang)) {
          const raw = localStorage.getItem(k)
          memoryCache.set(lang, raw ? JSON.parse(raw) : {})
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function getLangCache(lang: LanguageCode): Record<string, string> {
  if (!memoryCache.has(lang)) {
    try {
      const raw = localStorage.getItem(`${CACHE_PREFIX}${lang}`)
      memoryCache.set(lang, raw ? JSON.parse(raw) : {})
    } catch {
      memoryCache.set(lang, {})
    }
  }
  return memoryCache.get(lang)!
}

function saveLangCache(lang: LanguageCode, cache: Record<string, string>) {
  try {
    const entries = Object.entries(cache).slice(-1500)
    localStorage.setItem(`${CACHE_PREFIX}${lang}`, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    // Ignore quota errors
  }
}

function sanitizeTranslatedText(text: string): string {
  return text
    .replace(/<\/?g\b[^>]*>/gi, '')
    .replace(/<\/?[a-z]+\b[^>]*>/gi, '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

function isUsefulTranslation(orig: string, translated: string, targetLang: LanguageCode): boolean {
  const tr = sanitizeTranslatedText(translated)
  if (!tr) return false
  if (targetLang !== 'en' && tr.toLowerCase() === orig.trim().toLowerCase()) {
    if (/^[\x00-\x7F]+$/.test(orig)) return false
  }
  return true
}

function shouldTranslateString(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length < 2) return false
  if (/^[\d\s.,₹%+\-:/()·•]+$/.test(trimmed)) return false
  if (/^https?:\/\//i.test(trimmed)) return false
  if (trimmed === 'WelFair') return false
  return true
}

function collectTextNodes(root: Node): Text[] {
  const nodes: Text[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement
      if (!parent) return NodeFilter.FILTER_REJECT
      if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT
      if (parent.closest('[data-no-translate="true"]')) return NodeFilter.FILTER_REJECT
      const val = node.nodeValue || ''
      if (!shouldTranslateString(val)) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    },
  })
  let current = walker.nextNode()
  while (current) {
    nodes.push(current as Text)
    current = walker.nextNode()
  }
  return nodes
}

function collectPlaceholderElements(): (HTMLInputElement | HTMLTextAreaElement)[] {
  const els = Array.from(
    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]')
  )
  return els.filter((el) => !el.closest('[data-no-translate="true"]') && shouldTranslateString(el.placeholder))
}

function isElementNearViewport(el: Element | null): boolean {
  if (!el || typeof el.getBoundingClientRect !== 'function') return true
  const rect = el.getBoundingClientRect()
  const vh = typeof window !== 'undefined' ? window.innerHeight || 800 : 800
  return rect.bottom >= -150 && rect.top <= vh * 1.6
}

function chunkKeys(keys: string[], maxItems = 14, maxChars = 1000): string[][] {
  const chunks: string[][] = []
  let current: string[] = []
  let curLen = 0
  for (const key of keys) {
    const cleanLen = key.length + 8
    if (current.length > 0 && (current.length >= maxItems || curLen + cleanLen > maxChars)) {
      chunks.push(current)
      current = [key]
      curLen = cleanLen
    } else {
      current.push(key)
      curLen += cleanLen
    }
  }
  if (current.length > 0) chunks.push(current)
  return chunks
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve()
      return
    }
    const id = window.setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(id)
        resolve()
      },
      { once: true }
    )
  })
}

async function gtxTranslateRaw(
  text: string,
  targetLang: LanguageCode,
  signal: AbortSignal,
  sourceLang: 'en' | 'auto' = 'auto'
): Promise<string | null> {
  try {
    const url = new URL('https://translate.googleapis.com/translate_a/single')
    url.searchParams.set('client', 'gtx')
    url.searchParams.set('sl', sourceLang)
    url.searchParams.set('tl', targetLang)
    url.searchParams.set('dt', 't')
    url.searchParams.set('q', text)

    const res = await fetch(url.toString(), { signal })
    if (!res.ok) return null
    const data = await res.json()
    if (Array.isArray(data) && Array.isArray(data[0])) {
      const combined = data[0].map((part: unknown) => (Array.isArray(part) && part[0] ? String(part[0]) : '')).join('')
      return combined || null
    }
  } catch {
    return null
  }
  return null
}

async function myMemoryTranslateSingle(
  text: string,
  targetLang: LanguageCode,
  signal: AbortSignal
): Promise<string | null> {
  if (text.length > 480) return null
  try {
    const url = new URL('https://api.mymemory.translated.net/get')
    url.searchParams.set('q', text)
    url.searchParams.set('langpair', `en|${targetLang}`)
    const res = await fetch(url.toString(), { signal })
    if (!res.ok) return null
    const data = await res.json()
    const translated = data?.responseData?.translatedText
    if (typeof translated === 'string') {
      const cleaned = sanitizeTranslatedText(translated)
      if (cleaned) return cleaned
    }
  } catch {
    return null
  }
  return null
}

async function translateIndexedChunkViaBrowser(
  chunk: string[],
  targetLang: LanguageCode,
  signal: AbortSignal
): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  if (signal.aborted || chunk.length === 0) return out

  const isAllAscii = chunk.every((k) => /^[\x00-\x7F]+$/.test(k))
  const sl: 'en' | 'auto' = isAllAscii ? 'en' : 'auto'
  const indexedPayload = chunk.map((k, idx) => `⟦${idx}⟧ ${k.replace(/\r?\n+/g, ' ').trim()}`).join('\n')

  const raw = await gtxTranslateRaw(indexedPayload, targetLang, signal, sl)
  if (raw) {
    const regex = /⟦\s*(\d+)\s*⟧\s*([\s\S]*?)(?=⟦\s*\d+\s*⟧|$)/g
    let match: RegExpExecArray | null
    while ((match = regex.exec(raw)) !== null) {
      const idx = Number(match[1])
      if (idx >= 0 && idx < chunk.length) {
        const cleaned = sanitizeTranslatedText(match[2])
        const orig = chunk[idx]
        if (cleaned && isUsefulTranslation(orig, cleaned, targetLang)) {
          out[orig] = cleaned
        }
      }
    }
  }

  // Fallback sequentially (never burst 15 requests) for any items missed in indexed parsing
  const missing = chunk.filter((k) => !out[k])
  if (missing.length > 0 && !signal.aborted) {
    for (const orig of missing) {
      if (signal.aborted) break
      const gtx = await gtxTranslateRaw(orig, targetLang, signal, /^[\x00-\x7F]+$/.test(orig) ? 'en' : 'auto')
      const cleanedGtx = gtx ? sanitizeTranslatedText(gtx) : null
      if (cleanedGtx && isUsefulTranslation(orig, cleanedGtx, targetLang)) {
        out[orig] = cleanedGtx
      } else {
        const mm = await myMemoryTranslateSingle(orig, targetLang, signal)
        if (mm && isUsefulTranslation(orig, mm, targetLang)) {
          out[orig] = mm
        }
      }
      await sleep(75, signal)
    }
  }

  return out
}

async function translateBatchResilient(
  batch: string[],
  targetLang: LanguageCode,
  signal: AbortSignal
): Promise<Record<string, string>> {
  const collected: Record<string, string> = {}
  const glossary = STATIC_GLOSSARY[targetLang] || {}
  const unmapped: string[] = []

  for (const key of batch) {
    if (glossary[key]) {
      collected[key] = glossary[key]
    } else {
      unmapped.push(key)
    }
  }

  if (unmapped.length === 0) return collected

  if (Date.now() > backendTranslateCooldownUntil && (API_BASE || typeof window !== 'undefined')) {
    const apiTimeoutCtrl = new AbortController()
    const onParentAbort = () => apiTimeoutCtrl.abort()
    signal.addEventListener('abort', onParentAbort, { once: true })
    const timer = window.setTimeout(() => apiTimeoutCtrl.abort(), 2200)
    let gotAny = false
    try {
      const res = await fetch(`${API_BASE}/api/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          texts: unmapped,
          target_lang: targetLang,
          source_lang: 'auto',
        }),
        signal: apiTimeoutCtrl.signal,
      })
      if (res.ok) {
        const data: { translations?: Record<string, string> } = await res.json()
        for (const [k, v] of Object.entries(data.translations || {})) {
          const cleaned = sanitizeTranslatedText(v || '')
          if (cleaned && isUsefulTranslation(k, cleaned, targetLang)) {
            collected[k] = cleaned
            gotAny = true
          }
        }
      }
    } catch {
      // Backend cold or timed out
    } finally {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', onParentAbort)
    }
    if (!gotAny) {
      backendTranslateCooldownUntil = Date.now() + 5 * 60 * 1000
    }
  }

  const remaining = unmapped.filter((k) => !collected[k])
  if (remaining.length > 0 && !signal.aborted) {
    const chunks = chunkKeys(remaining, 14, 1000)
    // Gentle 2-lane pacing avoids upstream 429 rate-limits and CORS rejections
    for (let i = 0; i < chunks.length; i += 2) {
      if (signal.aborted) break
      const pair = chunks.slice(i, i + 2)
      const maps = await Promise.all(
        pair.map((c) => translateIndexedChunkViaBrowser(c, targetLang, signal))
      )
      for (const m of maps) {
        Object.assign(collected, m)
      }
      if (i + 2 < chunks.length) {
        await sleep(90, signal)
      }
    }
  }

  return collected
}

export async function translateTextForSpeech(text: string, targetLang: LanguageCode): Promise<string> {
  if (!text.trim() || targetLang === 'en') return text
  const key = text.trim()
  const glossary = STATIC_GLOSSARY[targetLang]
  if (glossary?.[key]) return glossary[key]

  const cache = getLangCache(targetLang)
  if (cache[key] && isUsefulTranslation(key, cache[key], targetLang)) {
    return sanitizeTranslatedText(cache[key])
  }
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 5000)
  try {
    const map = await translateBatchResilient([key], targetLang, ctrl.signal)
    const tr = map[key]
    if (tr && isUsefulTranslation(key, tr, targetLang)) {
      cache[key] = tr
      saveLangCache(targetLang, cache)
      return tr
    }
  } finally {
    window.clearTimeout(timer)
  }
  return text
}

export function useAutoTranslate(language: LanguageCode) {
  const activeLangRef = useRef<LanguageCode>(language)

  useEffect(() => {
    activeLangRef.current = language
    document.documentElement.lang = language
    hydrateAllCachedLanguages()

    let cancelled = false
    let isRunning = false
    let isMutating = false
    let rerunPending = false
    let timerId: number | null = null
    const abortController = new AbortController()

    const applyTranslation = async () => {
      if (cancelled) return
      if (isRunning) {
        rerunPending = true
        return
      }
      isRunning = true

      try {
        const targetLang = language
        const nodes = collectTextNodes(document.body)
        const placeholderEls = collectPlaceholderElements()

        if (targetLang === 'en') {
          isMutating = true
          try {
            for (const node of nodes) {
              if (translatedTextNodes.has(node)) {
                const orig = originalTextMap.get(node)
                if (orig !== undefined && node.nodeValue !== orig) {
                  node.nodeValue = orig
                }
                translatedTextNodes.delete(node)
              }
            }
            for (const el of placeholderEls) {
              if (translatedPlaceholderEls.has(el)) {
                const origPh = originalPlaceholderMap.get(el)
                if (origPh !== undefined && el.placeholder !== origPh) {
                  el.placeholder = origPh
                }
                translatedPlaceholderEls.delete(el)
              }
            }
          } finally {
            isMutating = false
          }
          return
        }

        const cache = getLangCache(targetLang)
        const glossary = STATIC_GLOSSARY[targetLang] || {}
        const allKnownTranslations = new Set<string>()
        for (const langCache of memoryCache.values()) {
          for (const val of Object.values(langCache)) {
            allKnownTranslations.add(val)
          }
        }
        for (const gMap of Object.values(STATIC_GLOSSARY)) {
          if (gMap) {
            for (const val of Object.values(gMap)) {
              allKnownTranslations.add(val)
            }
          }
        }

        const priorityUncachedKeys = new Set<string>()
        const uncachedTextNodes = new Map<string, Text[]>()
        const uncachedPlaceholders = new Map<string, (HTMLInputElement | HTMLTextAreaElement)[]>()

        isMutating = true
        try {
          for (const node of nodes) {
            const currentVal = node.nodeValue || ''
            if (!translatedTextNodes.has(node) && detectLanguageFromText(currentVal) === targetLang) {
              continue
            }

            let orig = originalTextMap.get(node)
            if (orig === undefined) {
              orig = currentVal
              originalTextMap.set(node, orig)
            } else {
              const trimmedCurr = currentVal.trim()
              if (currentVal !== orig && !allKnownTranslations.has(trimmedCurr)) {
                orig = currentVal
                originalTextMap.set(node, orig)
                translatedTextNodes.delete(node)
              }
            }

            const key = orig.trim()
            const resolved = glossary[key] || cache[key]
            if (resolved && isUsefulTranslation(key, resolved, targetLang)) {
              const clean = sanitizeTranslatedText(resolved)
              const leading = orig.match(/^\s*/)?.[0] || ''
              const trailing = orig.match(/\s*$/)?.[0] || ''
              const nextVal = `${leading}${clean}${trailing}`
              if (node.nodeValue !== nextVal) {
                node.nodeValue = nextVal
              }
              translatedTextNodes.add(node)
            } else {
              // Ensure switching languages (e.g. Hindi -> Kannada) never leaves stale previous-language text visible
              if (translatedTextNodes.has(node) && node.nodeValue !== orig) {
                node.nodeValue = orig
                translatedTextNodes.delete(node)
              }
              const list = uncachedTextNodes.get(key) || []
              list.push(node)
              uncachedTextNodes.set(key, list)
              if (isElementNearViewport(node.parentElement)) {
                priorityUncachedKeys.add(key)
              }
            }
          }

          for (const el of placeholderEls) {
            const currentPh = el.placeholder
            if (!translatedPlaceholderEls.has(el) && detectLanguageFromText(currentPh) === targetLang) {
              continue
            }

            let origPh = originalPlaceholderMap.get(el)
            if (origPh === undefined) {
              origPh = currentPh
              originalPlaceholderMap.set(el, origPh)
            } else if (currentPh !== origPh && !allKnownTranslations.has(currentPh.trim())) {
              origPh = currentPh
              originalPlaceholderMap.set(el, origPh)
              translatedPlaceholderEls.delete(el)
            }
            const key = origPh.trim()
            const resolved = glossary[key] || cache[key]
            if (resolved && isUsefulTranslation(key, resolved, targetLang)) {
              const clean = sanitizeTranslatedText(resolved)
              if (el.placeholder !== clean) el.placeholder = clean
              translatedPlaceholderEls.add(el)
            } else {
              if (translatedPlaceholderEls.has(el) && el.placeholder !== origPh) {
                el.placeholder = origPh
                translatedPlaceholderEls.delete(el)
              }
              const list = uncachedPlaceholders.get(key) || []
              list.push(el)
              uncachedPlaceholders.set(key, list)
              if (isElementNearViewport(el)) {
                priorityUncachedKeys.add(key)
              }
            }
          }
        } finally {
          isMutating = false
        }

        const allKeys = Array.from(new Set([...uncachedTextNodes.keys(), ...uncachedPlaceholders.keys()]))
        if (allKeys.length === 0) return

        // Translate currently visible elements first before offscreen content
        const pendingKeys = [
          ...allKeys.filter((k) => priorityUncachedKeys.has(k)),
          ...allKeys.filter((k) => !priorityUncachedKeys.has(k)),
        ]

        const chunks = chunkKeys(pendingKeys, 14, 1000)
        for (let i = 0; i < chunks.length; i += 2) {
          if (cancelled || activeLangRef.current !== targetLang) break
          const pair = chunks.slice(i, i + 2)
          const maps = await Promise.all(
            pair.map((batch) => translateBatchResilient(batch, targetLang, abortController.signal))
          )
          if (cancelled || activeLangRef.current !== targetLang) break

          isMutating = true
          let wroteAny = false
          try {
            for (const translations of maps) {
              for (const [key, rawTranslated] of Object.entries(translations)) {
                const translated = sanitizeTranslatedText(rawTranslated)
                if (!translated || !isUsefulTranslation(key, translated, targetLang)) continue
                cache[key] = translated
                wroteAny = true
                for (const node of uncachedTextNodes.get(key) || []) {
                  if (!node.isConnected) continue
                  const orig = originalTextMap.get(node) || key
                  const leading = orig.match(/^\s*/)?.[0] || ''
                  const trailing = orig.match(/\s*$/)?.[0] || ''
                  node.nodeValue = `${leading}${translated}${trailing}`
                  translatedTextNodes.add(node)
                }
                for (const el of uncachedPlaceholders.get(key) || []) {
                  if (!el.isConnected) continue
                  el.placeholder = translated
                  translatedPlaceholderEls.add(el)
                }
              }
            }
            if (wroteAny) {
              saveLangCache(targetLang, cache)
            }
          } finally {
            isMutating = false
          }

          if (i + 2 < chunks.length) {
            await sleep(80, abortController.signal)
          }
        }
      } finally {
        isRunning = false
        if (rerunPending && !cancelled && activeLangRef.current === language) {
          rerunPending = false
          void applyTranslation()
        }
      }
    }

    const scheduleTranslate = () => {
      if (cancelled) return
      if (timerId) window.clearTimeout(timerId)
      timerId = window.setTimeout(() => {
        void applyTranslation()
      }, 90)
    }

    void applyTranslation()

    const observer = new MutationObserver(() => {
      if (!cancelled && !isMutating) {
        scheduleTranslate()
      }
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    return () => {
      cancelled = true
      abortController.abort()
      observer.disconnect()
      if (timerId) window.clearTimeout(timerId)
    }
  }, [language])
}
