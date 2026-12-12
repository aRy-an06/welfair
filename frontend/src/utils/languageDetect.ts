import type { LanguageCode } from '../types/welfair'

const MARATHI_MARKERS = ['मी', 'आहे', 'माझं', 'माझे', 'माझी', 'शेतकरी', 'मला', 'आणि', 'नाही']
const ROMAN_HINDI = ['main', 'mera', 'meri', 'kisan', 'yojana', 'chahiye', 'hum', 'aap', 'rupaiye', 'saal', 'mahila', 'batao', 'hoon', 'hain']
const ROMAN_KANNADA = ['nanu', 'nanna', 'nanage', 'raitha', 'varsha', 'beku', 'yojane', 'heli', 'matte', 'idu']
const ROMAN_TAMIL = ['naan', 'enaku', 'vivasaayi', 'varumanam', 'thittam', 'vayasu', 'venum']
const ROMAN_TELUGU = ['nenu', 'naaku', 'raithu', 'aadayam', 'pathakam', 'kavali']
const ROMAN_MARATHI = ['mala', 'majha', 'shetkari', 'aahe', 'pahije']

export function detectLanguageFromText(text: string): LanguageCode {
  const s = text.trim()
  if (!s) return 'en'

  if (/[\u0C80-\u0CFF]/.test(s)) return 'kn'
  if (/[\u0B80-\u0BFF]/.test(s)) return 'ta'
  if (/[\u0C00-\u0C7F]/.test(s)) return 'te'
  if (/[\u0980-\u09FF]/.test(s)) return 'bn'
  if (/[\u0A80-\u0AFF]/.test(s)) return 'gu'
  if (/[\u0D00-\u0D7F]/.test(s)) return 'ml'
  if (/[\u0A00-\u0A7F]/.test(s)) return 'pa'
  if (/[\u0900-\u097F]/.test(s)) {
    const isMarathi = MARATHI_MARKERS.some((w) => s.includes(w))
    return isMarathi ? 'mr' : 'hi'
  }

  const words = s.toLowerCase().split(/\s+/)
  const scores: [LanguageCode, number][] = [
    ['hi', words.filter((w) => ROMAN_HINDI.includes(w)).length],
    ['kn', words.filter((w) => ROMAN_KANNADA.includes(w)).length],
    ['ta', words.filter((w) => ROMAN_TAMIL.includes(w)).length],
    ['te', words.filter((w) => ROMAN_TELUGU.includes(w)).length],
    ['mr', words.filter((w) => ROMAN_MARATHI.includes(w)).length],
  ]
  scores.sort((a, b) => b[1] - a[1])
  if (scores[0][1] >= 2) return scores[0][0]

  return 'en'
}
