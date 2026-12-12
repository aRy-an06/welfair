import { useEffect, useRef } from 'react'
import { API_BASE } from '../services/api'
import type { LanguageCode } from '../types/welfair'
import { detectLanguageFromText } from '../utils/languageDetect'

const CACHE_PREFIX = 'welfair_tr_v3_'
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'INPUT'])
const originalTextMap = new WeakMap<Text, string>()
const translatedTextNodes = new WeakSet<Text>()
const originalPlaceholderMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>()
const translatedPlaceholderEls = new WeakSet<HTMLInputElement | HTMLTextAreaElement>()
const memoryCache = new Map<string, Record<string, string>>()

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
    const entries = Object.entries(cache).slice(-1200)
    localStorage.setItem(`${CACHE_PREFIX}${lang}`, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    // Ignore quota errors
  }
}

function isUsefulTranslation(orig: string, translated: string, targetLang: LanguageCode): boolean {
  const tr = translated.trim()
  if (!tr) return false
  if (targetLang !== 'en' && tr.toLowerCase() === orig.trim().toLowerCase()) {
    // Do not cache untranslated ASCII pass-throughs
    if (/^[\x00-\x7F]+$/.test(orig)) return false
  }
  return true
}

function shouldTranslateString(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length < 2) return false
  if (/^[\d\s.,₹%+\-:/()·•]+$/.test(trimmed)) return false
  if (/^https?:\/\//i.test(trimmed)) return false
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

function chunkKeys(keys: string[], maxItems = 15, maxChars = 1200): string[][] {
  const chunks: string[][] = []
  let current: string[] = []
  let curLen = 0
  for (const key of keys) {
    const cleanLen = key.length + 1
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

async function gtxTranslateRaw(text: string, targetLang: LanguageCode, signal: AbortSignal): Promise<string | null> {
  try {
    const url = new URL('https://translate.googleapis.com/translate_a/single')
    url.searchParams.set('client', 'gtx')
    url.searchParams.set('sl', 'auto')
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
    if (typeof translated === 'string' && translated.trim()) {
      return translated.trim()
    }
  } catch {
    return null
  }
  return null
}

async function translateDirectlyInBrowser(
  keys: string[],
  targetLang: LanguageCode,
  signal: AbortSignal
): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  const subChunks = chunkKeys(keys, 15, 1150)

  for (const chunk of subChunks) {
    if (signal.aborted) break
    const normalized = chunk.map((k) => k.replace(/\r?\n+/g, ' ').trim())
    const raw = await gtxTranslateRaw(normalized.join('\n'), targetLang, signal)
    if (raw) {
      const lines = raw.split('\n').map((l) => l.trim())
      if (lines.length === chunk.length && lines.every(Boolean)) {
        chunk.forEach((orig, idx) => {
          out[orig] = lines[idx]
        })
        continue
      }
    }

    // Fallback per-item within chunk
    await Promise.all(
      chunk.map(async (orig) => {
        if (signal.aborted) return
        const gtx = await gtxTranslateRaw(orig, targetLang, signal)
        if (gtx && isUsefulTranslation(orig, gtx, targetLang)) {
          out[orig] = gtx
          return
        }
        const mm = await myMemoryTranslateSingle(orig, targetLang, signal)
        if (mm && isUsefulTranslation(orig, mm, targetLang)) {
          out[orig] = mm
        }
      })
    )
  }
  return out
}

async function translateBatchResilient(
  batch: string[],
  targetLang: LanguageCode,
  signal: AbortSignal
): Promise<Record<string, string>> {
  const collected: Record<string, string> = {}

  if (API_BASE || typeof window !== 'undefined') {
    const apiTimeoutCtrl = new AbortController()
    const onParentAbort = () => apiTimeoutCtrl.abort()
    signal.addEventListener('abort', onParentAbort, { once: true })
    const timer = window.setTimeout(() => apiTimeoutCtrl.abort(), 4500)
    try {
      const res = await fetch(`${API_BASE}/api/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          texts: batch,
          target_lang: targetLang,
          source_lang: 'auto',
        }),
        signal: apiTimeoutCtrl.signal,
      })
      if (res.ok) {
        const data: { translations?: Record<string, string> } = await res.json()
        for (const [k, v] of Object.entries(data.translations || {})) {
          if (v && isUsefulTranslation(k, v, targetLang)) {
            collected[k] = v
          }
        }
      }
    } catch {
      // Backend cold or slow; proceed directly to browser CORS translation fallback
    } finally {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', onParentAbort)
    }
  }

  const remaining = batch.filter((k) => !collected[k])
  if (remaining.length > 0 && !signal.aborted) {
    const browserMap = await translateDirectlyInBrowser(remaining, targetLang, signal)
    Object.assign(collected, browserMap)
  }

  return collected
}

export async function translateTextForSpeech(text: string, targetLang: LanguageCode): Promise<string> {
  if (!text.trim() || targetLang === 'en') return text
  const cache = getLangCache(targetLang)
  const key = text.trim()
  if (cache[key] && isUsefulTranslation(key, cache[key], targetLang)) {
    return cache[key]
  }
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 4500)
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
        const allKnownTranslations = new Set<string>()
        for (const langCache of memoryCache.values()) {
          for (const val of Object.values(langCache)) {
            allKnownTranslations.add(val)
          }
        }

        const uncachedTextNodes = new Map<string, Text[]>()
        const uncachedPlaceholders = new Map<string, (HTMLInputElement | HTMLTextAreaElement)[]>()

        isMutating = true
        try {
          for (const node of nodes) {
            const currentVal = node.nodeValue || ''
            // Skip nodes already rendered in the target non-Latin script (e.g., via static i18n)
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
              }
            }

            const key = orig.trim()
            const cachedVal = cache[key]
            if (cachedVal && isUsefulTranslation(key, cachedVal, targetLang)) {
              const leading = orig.match(/^\s*/)?.[0] || ''
              const trailing = orig.match(/\s*$/)?.[0] || ''
              const nextVal = `${leading}${cachedVal}${trailing}`
              if (node.nodeValue !== nextVal) {
                node.nodeValue = nextVal
              }
              translatedTextNodes.add(node)
            } else {
              const list = uncachedTextNodes.get(key) || []
              list.push(node)
              uncachedTextNodes.set(key, list)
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
            }
            const key = origPh.trim()
            const cachedVal = cache[key]
            if (cachedVal && isUsefulTranslation(key, cachedVal, targetLang)) {
              if (el.placeholder !== cachedVal) el.placeholder = cachedVal
              translatedPlaceholderEls.add(el)
            } else {
              const list = uncachedPlaceholders.get(key) || []
              list.push(el)
              uncachedPlaceholders.set(key, list)
            }
          }
        } finally {
          isMutating = false
        }

        const pendingKeys = Array.from(new Set([...uncachedTextNodes.keys(), ...uncachedPlaceholders.keys()]))
        if (pendingKeys.length === 0) return

        // Process batches with bounded concurrency (3 parallel batches) for fast full-page + scheme translation
        const batches: string[][] = []
        for (let i = 0; i < pendingKeys.length; i += 45) {
          batches.push(pendingKeys.slice(i, i + 45))
        }

        for (let i = 0; i < batches.length; i += 3) {
          if (cancelled || activeLangRef.current !== targetLang) break
          const group = batches.slice(i, i + 3)
          const maps = await Promise.all(
            group.map((batch) => translateBatchResilient(batch, targetLang, abortController.signal))
          )
          if (cancelled || activeLangRef.current !== targetLang) break

          isMutating = true
          try {
            for (const translations of maps) {
              for (const [key, translated] of Object.entries(translations)) {
                if (!translated || !isUsefulTranslation(key, translated, targetLang)) continue
                cache[key] = translated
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
            saveLangCache(targetLang, cache)
          } finally {
            isMutating = false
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
