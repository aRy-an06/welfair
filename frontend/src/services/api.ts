import { FALLBACK_SCHEMES } from '../data/demoData'
import { db } from '../database/db'
import type {
  AssistantQueryResponse,
  EligibilityResult,
  LanguageCode,
  Scheme,
  UserProfile,
} from '../types/welfair'
import { evaluateAllOffline, parseQueryOffline } from '../utils/offlineEligibility'

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

function toProfilePayload(profile: Partial<UserProfile>) {
  return {
    age: profile.age ?? null,
    state: profile.state || null,
    district: profile.district || null,
    annual_income: profile.annual_income ?? null,
    occupation: profile.occupation || null,
    employment_status: profile.employment_status || null,
    education_level: profile.education_level || null,
    gender: profile.gender || null,
    residence_type: profile.residence_type || null,
    social_category: profile.social_category || null,
    disability_status: profile.disability_status ?? null,
    family_circumstances: profile.family_circumstances || [],
  }
}

export async function fetchSchemes(params?: {
  category?: string
  level?: string
  state?: string
  q?: string
}): Promise<{ schemes: Scheme[]; fromOfflineCache: boolean }> {
  const query = new URLSearchParams()
  if (params?.category && params.category !== 'All') query.set('category', params.category)
  if (params?.level && params.level !== 'All') query.set('level', params.level)
  if (params?.state && params.state !== 'All') query.set('state', params.state)
  if (params?.q) query.set('q', params.q)

  try {
    const res = await fetch(`${API_BASE}/api/schemes?${query.toString()}`, {
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) throw new Error('API error')
    const data: Scheme[] = await res.json()
    if (!params?.category && !params?.level && !params?.state && !params?.q && data.length > 0) {
      await db.cachedSchemes.bulkPut(data)
    }
    return { schemes: data, fromOfflineCache: false }
  } catch {
    let cached = await db.cachedSchemes.toArray()
    if (cached.length === 0) {
      cached = FALLBACK_SCHEMES
      await db.cachedSchemes.bulkPut(cached)
    }
    const qNorm = (params?.q || '').toLowerCase()
    const filtered = cached.filter((s) => {
      if (params?.category && params.category !== 'All' && s.category !== params.category) return false
      if (params?.level && params.level !== 'All' && s.level !== params.level) return false
      if (qNorm && !`${s.name} ${s.short_name} ${s.description} ${s.category}`.toLowerCase().includes(qNorm)) {
        return false
      }
      return true
    })
    return { schemes: filtered, fromOfflineCache: true }
  }
}

export async function fetchSchemeById(id: string): Promise<Scheme | null> {
  try {
    const res = await fetch(`${API_BASE}/api/schemes/${encodeURIComponent(id)}`, {
      signal: AbortSignal.timeout(15000),
    })
    if (res.ok) {
      const data: Scheme = await res.json()
      await db.cachedSchemes.put(data)
      return data
    }
  } catch {
    // Fallback to local saved or cached scheme
  }
  const saved = await db.savedSchemes.get(id)
  if (saved) return saved.scheme
  const cached = await db.cachedSchemes.get(id)
  if (cached) return cached
  return FALLBACK_SCHEMES.find((s) => s.id === id) ?? null
}

export async function evaluateEligibility(profile: Partial<UserProfile>): Promise<{
  results: EligibilityResult[]
  fromOfflineCache: boolean
}> {
  try {
    const res = await fetch(`${API_BASE}/api/eligibility/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toProfilePayload(profile)),
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) throw new Error('API error')
    const data = await res.json()
    return { results: data.results, fromOfflineCache: false }
  } catch {
    const { schemes } = await fetchSchemes()
    return { results: evaluateAllOffline(profile, schemes), fromOfflineCache: true }
  }
}

export async function queryAssistant(
  query: string,
  language: LanguageCode,
  profile?: Partial<UserProfile>
): Promise<AssistantQueryResponse & { fromOfflineCache: boolean }> {
  try {
    const res = await fetch(`${API_BASE}/api/assistant/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        language,
        profile: profile ? toProfilePayload(profile) : null,
      }),
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok) throw new Error('API error')
    const data: AssistantQueryResponse = await res.json()
    return { ...data, fromOfflineCache: false }
  } catch {
    const { schemes } = await fetchSchemes()
    const parsed = parseQueryOffline(query, profile)
    const results = evaluateAllOffline(parsed.extracted_profile, schemes)
    return {
      ...parsed,
      results,
      fromOfflineCache: true,
    }
  }
}
