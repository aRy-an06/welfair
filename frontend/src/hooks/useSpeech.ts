import { useCallback, useEffect, useRef, useState } from 'react'
import { SUPPORTED_LANGUAGES } from '../utils/i18n'
import { detectLanguageFromText } from '../utils/languageDetect'
import type { LanguageCode } from '../types/welfair'

interface SpeechRecognitionAlternative {
  transcript: string
}

interface SpeechRecognitionResultItem {
  isFinal: boolean
  0: SpeechRecognitionAlternative
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultItem>
}

interface SpeechRecognitionInstance {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance
  }
}

export interface StartListeningOptions {
  onTranscript: (text: string, detectedLang: LanguageCode) => void
  onInterim?: (liveText: string) => void
  overrideLang?: LanguageCode
}

export function useSpeech(language: LanguageCode) {
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [sttError, setSttError] = useState<string | null>(null)
  const [sttUnavailableInBrowser, setSttUnavailableInBrowser] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const latestTranscriptRef = useRef<string>('')
  const finalizedRef = useRef<boolean>(false)
  const onTranscriptRef = useRef<((text: string, detectedLang: LanguageCode) => void) | null>(null)

  const sttSupported =
    typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  const speechLang = SUPPORTED_LANGUAGES.find((l) => l.code === language)?.speechLang ?? 'en-IN'

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort()
      } catch {
        // Ignore cleanup errors
      }
    }
  }, [])

  const startListening = useCallback(
    ({ onTranscript, onInterim, overrideLang }: StartListeningOptions) => {
      setSttError(null)
      setSttUnavailableInBrowser(false)

      if (!sttSupported) {
        setSttUnavailableInBrowser(true)
        setSttError(
          'Speech recognition is not supported in this browser. Type your query or tap a sample voice query below.'
        )
        return
      }
      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
      if (!Ctor) return

      // Cleanly abort any prior recognition session before starting a new one
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // Ignore
        }
        recognitionRef.current = null
      }

      const startWithLang = (langToUse: string, allowFallback: boolean) => {
        try {
          const recognition = new Ctor()
          recognition.lang = langToUse
          recognition.continuous = false
          recognition.interimResults = true
          recognition.maxAlternatives = 1

          latestTranscriptRef.current = ''
          finalizedRef.current = false
          onTranscriptRef.current = onTranscript

          recognition.onresult = (event) => {
            let fullText = ''
            let hasFinal = false
            for (let i = 0; i < event.results.length; i += 1) {
              const res = event.results[i]
              const piece = res?.[0]?.transcript || ''
              fullText += piece
              if (res?.isFinal) hasFinal = true
            }
            const trimmed = fullText.trim()
            if (!trimmed) return

            latestTranscriptRef.current = trimmed
            onInterim?.(trimmed)

            if (hasFinal && !finalizedRef.current) {
              finalizedRef.current = true
              const detected = detectLanguageFromText(trimmed)
              onTranscript(trimmed, detected)
            }
          }

          recognition.onerror = (event) => {
            if (event.error === 'aborted') {
              setIsListening(false)
              return
            }
            if (event.error === 'language-not-supported' && allowFallback && langToUse !== 'en-IN') {
              startWithLang('en-IN', false)
              return
            }
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
              setSttError('Microphone permission was denied. Allow mic access in browser settings or type your query below.')
            } else if (event.error === 'network') {
              setSttUnavailableInBrowser(true)
              setSttError(
                'Browser speech-to-text service is unreachable in this browser/webview (works natively in Google Chrome, Edge, and Android Chrome). Type in any language or tap a sample voice query below.'
              )
            } else if (event.error === 'no-speech') {
              setSttError('No speech was detected. Please speak closer to the mic or type your query.')
            } else {
              setSttError(`Speech recognition error (${event.error}). Please type your query below.`)
            }
            setIsListening(false)
            recognitionRef.current = null
          }

          recognition.onend = () => {
            setIsListening(false)
            recognitionRef.current = null
            // Deliver unfinalized interim transcript if user stopped speaking or clicked stop
            if (!finalizedRef.current && latestTranscriptRef.current && onTranscriptRef.current) {
              finalizedRef.current = true
              const text = latestTranscriptRef.current
              onTranscriptRef.current(text, detectLanguageFromText(text))
            }
          }

          recognitionRef.current = recognition
          setIsListening(true)
          recognition.start()
        } catch {
          setIsListening(false)
          recognitionRef.current = null
          setSttError('Unable to start microphone. Please type your query below.')
        }
      }

      const targetSpeechLang =
        SUPPORTED_LANGUAGES.find((l) => l.code === (overrideLang || language))?.speechLang ?? speechLang
      startWithLang(targetSpeechLang, true)
    },
    [language, speechLang, sttSupported]
  )

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop()
    } catch {
      // Ignore
    }
    setIsListening(false)
  }, [])

  const speak = useCallback(
    (text: string) => {
      if (!ttsSupported || !text.trim()) return
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = speechLang
      utterance.rate = 0.95
      utterance.onend = () => setIsSpeaking(false)
      utterance.onerror = () => setIsSpeaking(false)
      setIsSpeaking(true)
      window.speechSynthesis.speak(utterance)
    },
    [speechLang, ttsSupported]
  )

  const stopSpeaking = useCallback(() => {
    if (!ttsSupported) return
    window.speechSynthesis.cancel()
    setIsSpeaking(false)
  }, [ttsSupported])

  return {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    sttError,
    sttUnavailableInBrowser,
    setSttError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  }
}
