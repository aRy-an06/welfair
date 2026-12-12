import { describe, expect, it } from 'vitest'
import { FALLBACK_SCHEMES } from '../data/demoData'
import { detectLanguageFromText } from './languageDetect'
import { evaluateSchemeOffline, parseQueryOffline } from './offlineEligibility'

describe('Offline deterministic eligibility & query parsing', () => {
  it('matches PM-KISAN for a 45-year-old farmer in Karnataka', () => {
    const pmKisan = FALLBACK_SCHEMES.find((s) => s.id === 'CENTRAL_PM_KISAN')!
    const res = evaluateSchemeOffline(
      { age: 45, state: 'Karnataka', occupation: 'farmer', annual_income: 150000 },
      pmKisan
    )
    expect(res.status).toBe('Eligible based on available information')
    expect(res.failed_conditions).toHaveLength(0)
  })

  it('never marks missing info as Not eligible', () => {
    const vidyasiri = FALLBACK_SCHEMES.find((s) => s.id === 'KA_VIDYASIRI')!
    const res = evaluateSchemeOffline({ state: 'Karnataka' }, vidyasiri)
    expect(res.status).toBe('Potentially eligible')
    expect(res.missing_information.length).toBeGreaterThan(0)
  })

  it('extracts structured fields from natural language farmer query', () => {
    const parsed = parseQueryOffline(
      'I am a 45-year-old farmer from Karnataka with an annual family income of Rs. 1.5 lakh.'
    )
    expect(parsed.extracted_profile.age).toBe(45)
    expect(parsed.extracted_profile.state).toBe('Karnataka')
    expect(parsed.extracted_profile.occupation).toBe('farmer')
    expect(parsed.extracted_profile.annual_income).toBe(150000)
  })

  it('auto-detects spoken Indian languages from transcript text', () => {
    expect(detectLanguageFromText('मैं कर्नाटक का 45 साल का किसान हूँ')).toBe('hi')
    expect(detectLanguageFromText('ನಾನು ಕರ್ನಾಟಕದ ರೈತ')).toBe('kn')
    expect(detectLanguageFromText('मी महाराष्ट्रातील शेतकरी आहे')).toBe('mr')
    expect(detectLanguageFromText('I am a farmer from Karnataka')).toBe('en')
  })
})
