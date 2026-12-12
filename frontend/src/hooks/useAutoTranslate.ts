import { useEffect, useRef } from 'react'
import { API_BASE } from '../services/api'
import type { LanguageCode } from '../types/welfair'
import { detectLanguageFromText } from '../utils/languageDetect'

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'INPUT'])
const originalTextMap = new WeakMap<Text, string>()
const translatedTextNodes = new WeakSet<Text>()
const originalPlaceholderMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>()
const translatedPlaceholderEls = new WeakSet<HTMLInputElement | HTMLTextAreaElement>()
const memoryCache = new Map<string, Record<string, string>>()

function getLangCache(lang: LanguageCode): Record<string, string> {
  if (!memoryCache.has(lang)) {
    try {
      const raw = localStorage.getItem(`welfair_tr_v2_${lang}`)
      memoryCache.set(lang, raw ? JSON.parse(raw) : {})
    } catch {
      memoryCache.set(lang, {})
    }
  }
  return memoryCache.get(lang)!
}

function saveLangCache(lang: LanguageCode, cache: Record<string, string>) {
  try {
    const entries = Object.entries(cache).slice(-800)
    localStorage.setItem(`welfair_tr_v2_${lang}`, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    // Ignore quota errors
  }
}

function shouldTranslateString(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length < 2) return false
  if (/^[\d\s.,₹%+\-:/()]+$/.test(trimmed)) return false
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

export function useAutoTranslate(language: LanguageCode) {
  const isMutatingRef = useRef(false)
  const isFetchingRef = useRef(false)
  const rerunRef = useRef(false)
  const timerRef = useRef<number | null>(null)
  const activeLangRef = useRef<LanguageCode>(language)

  useEffect(() => {
    activeLangRef.current = language
    document.documentElement.lang = language

    const restoreOriginals = (nodes: Text[], placeholderEls: (HTMLInputElement | HTMLTextAreaElement)[]) => {
      isMutatingRef.current = true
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
        isMutatingRef.current = false
      }
    }

    const applyTranslation = async () => {
      if (isMutatingRef.current) return
      if (isFetchingRef.current) {
        rerunRef.current = true
        return
      }

      const targetLang = activeLangRef.current
      const nodes = collectTextNodes(document.body)
      const placeholderEls = collectPlaceholderElements()

      if (targetLang === 'en') {
        restoreOriginals(nodes, placeholderEls)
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

      isMutatingRef.current = true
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
          if (cache[key]) {
            const leading = orig.match(/^\s*/)?.[0] || ''
            const trailing = orig.match(/\s*$/)?.[0] || ''
            const nextVal = `${leading}${cache[key]}${trailing}`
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
          if (cache[key]) {
            if (el.placeholder !== cache[key]) el.placeholder = cache[key]
            translatedPlaceholderEls.add(el)
          } else {
            const list = uncachedPlaceholders.get(key) || []
            list.push(el)
            uncachedPlaceholders.set(key, list)
          }
        }
      } finally {
        isMutatingRef.current = false
      }

      const pendingKeys = Array.from(new Set([...uncachedTextNodes.keys(), ...uncachedPlaceholders.keys()]))
      if (pendingKeys.length === 0) return

      isFetchingRef.current = true
      try {
        for (let i = 0; i < pendingKeys.length; i += 80) {
          if (activeLangRef.current !== targetLang) break
          const batch = pendingKeys.slice(i, i + 80)
          const res = await fetch(`${API_BASE}/api/translate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              texts: batch,
              target_lang: targetLang,
              source_lang: 'auto',
            }),
            signal: AbortSignal.timeout(18000),
          })
          if (!res.ok) break
          const data: { translations: Record<string, string> } = await res.json()
          const translations = data.translations || {}
          if (activeLangRef.current !== targetLang) break

          isMutatingRef.current = true
          try {
            for (const [key, translated] of Object.entries(translations)) {
              if (!translated) continue
              cache[key] = translated
              for (const node of uncachedTextNodes.get(key) || []) {
                const orig = originalTextMap.get(node) || key
                const leading = orig.match(/^\s*/)?.[0] || ''
                const trailing = orig.match(/\s*$/)?.[0] || ''
                node.nodeValue = `${leading}${translated}${trailing}`
                translatedTextNodes.add(node)
              }
              for (const el of uncachedPlaceholders.get(key) || []) {
                el.placeholder = translated
                translatedPlaceholderEls.add(el)
              }
            }
            saveLangCache(targetLang, cache)
          } finally {
            isMutatingRef.current = false
          }
        }
      } catch {
        // Offline or backend unavailable: gracefully keep existing text
      } finally {
        isFetchingRef.current = false
        if (rerunRef.current && activeLangRef.current === targetLang) {
          rerunRef.current = false
          void applyTranslation()
        }
      }
    }

    const scheduleTranslate = () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => {
        void applyTranslation()
      }, 120)
    }

    void applyTranslation()

    const observer = new MutationObserver(() => {
      if (!isMutatingRef.current) {
        scheduleTranslate()
      }
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    return () => {
      observer.disconnect()
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [language])
}
