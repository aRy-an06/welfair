import type {
  AssistantQueryResponse,
  EligibilityResult,
  EligibilityStatus,
  Scheme,
  UserProfile,
} from '../types/welfair'

const STATUS_PRIORITY: Record<EligibilityStatus, number> = {
  'Eligible based on available information': 0,
  'Potentially eligible': 1,
  'Insufficient information': 2,
  'Not eligible based on available information': 3,
}

const norm = (v?: string | null) => (v ?? '').trim().toLowerCase()

export function evaluateSchemeOffline(profile: Partial<UserProfile>, scheme: Scheme): EligibilityResult {
  const satisfied: string[] = []
  const failed: string[] = []
  const missing: string[] = []

  const applicableStates = (scheme.state_applicability || []).map(norm)
  if (applicableStates.length > 0 && !applicableStates.includes('all india')) {
    if (!profile.state?.trim()) {
      missing.push(`State of residence (required: ${scheme.state_applicability.join(', ')})`)
    } else if (applicableStates.includes(norm(profile.state))) {
      satisfied.push(`Resident of ${profile.state.trim()}`)
    } else {
      failed.push(
        `State restriction: applies to ${scheme.state_applicability.join(', ')}, not ${profile.state.trim()}`
      )
    }
  } else {
    satisfied.push('Available across India')
  }

  if (scheme.min_age !== null || scheme.max_age !== null) {
    if (profile.age === null || profile.age === undefined) {
      missing.push('Age')
    } else {
      const minOk = scheme.min_age === null || profile.age >= scheme.min_age
      const maxOk = scheme.max_age === null || profile.age <= scheme.max_age
      if (minOk && maxOk) {
        satisfied.push(`Age ${profile.age} meets age criteria`)
      } else {
        if (!minOk) failed.push(`Age ${profile.age} is below minimum age ${scheme.min_age}`)
        if (!maxOk) failed.push(`Age ${profile.age} exceeds maximum age ${scheme.max_age}`)
      }
    }
  }

  if (scheme.income_limit !== null) {
    if (profile.annual_income === null || profile.annual_income === undefined) {
      missing.push(`Annual family income (limit: Rs. ${scheme.income_limit.toLocaleString('en-IN')})`)
    } else if (profile.annual_income <= scheme.income_limit) {
      satisfied.push(`Annual income Rs. ${profile.annual_income.toLocaleString('en-IN')} is within limit`)
    } else {
      failed.push(`Annual income Rs. ${profile.annual_income.toLocaleString('en-IN')} exceeds Rs. ${scheme.income_limit.toLocaleString('en-IN')} limit`)
    }
  }

  const reqOcc = (scheme.occupations || []).map(norm)
  if (reqOcc.length > 0) {
    if (!profile.occupation?.trim()) {
      missing.push(`Occupation (${scheme.occupations.join(', ')})`)
    } else if (reqOcc.includes(norm(profile.occupation))) {
      satisfied.push(`Occupation '${profile.occupation}' matches`)
    } else {
      failed.push(`Occupation '${profile.occupation}' does not match (${scheme.occupations.join(', ')})`)
    }
  }

  const reqEmp = (scheme.employment_statuses || []).map(norm)
  if (reqEmp.length > 0) {
    if (!profile.employment_status?.trim()) {
      missing.push(`Employment status (${scheme.employment_statuses.join(', ')})`)
    } else if (reqEmp.includes(norm(profile.employment_status))) {
      satisfied.push(`Employment status '${profile.employment_status}' matches`)
    } else {
      failed.push(`Employment status '${profile.employment_status}' does not match`)
    }
  }

  const reqEdu = (scheme.education_levels || []).map(norm)
  if (reqEdu.length > 0) {
    if (!profile.education_level?.trim()) {
      missing.push(`Education level (${scheme.education_levels.join(', ')})`)
    } else if (reqEdu.includes(norm(profile.education_level))) {
      satisfied.push(`Education level '${profile.education_level}' matches`)
    } else {
      failed.push(`Education level '${profile.education_level}' does not match`)
    }
  }

  const reqGen = (scheme.genders || []).map(norm)
  if (reqGen.length > 0) {
    if (!profile.gender?.trim()) {
      missing.push(`Gender (${scheme.genders.join(', ')})`)
    } else if (reqGen.includes(norm(profile.gender))) {
      satisfied.push(`Gender criteria (${profile.gender}) satisfied`)
    } else {
      failed.push(`Restricted to ${scheme.genders.join(', ')}`)
    }
  }

  const reqRes = (scheme.residence_types || []).map(norm)
  if (reqRes.length > 0) {
    if (!profile.residence_type?.trim()) {
      missing.push(`Residence type (${scheme.residence_types.join(', ')})`)
    } else if (reqRes.includes(norm(profile.residence_type))) {
      satisfied.push(`${profile.residence_type} residence matches`)
    } else {
      failed.push(`Residence '${profile.residence_type}' does not match (${scheme.residence_types.join(', ')})`)
    }
  }

  const reqCat = (scheme.social_categories || []).map(norm)
  if (reqCat.length > 0) {
    if (!profile.social_category?.trim()) {
      missing.push(`Social category (${scheme.social_categories.join(', ')})`)
    } else if (reqCat.includes(norm(profile.social_category))) {
      satisfied.push(`Social category '${profile.social_category}' matches`)
    } else {
      failed.push(`Social category '${profile.social_category}' is outside (${scheme.social_categories.join(', ')})`)
    }
  }

  const reqFam = (scheme.family_conditions || []).map(norm)
  if (reqFam.length > 0) {
    const userFam = new Set((profile.family_circumstances || []).map(norm))
    if (reqFam.some((c) => userFam.has(c))) {
      satisfied.push('Family circumstance matches scheme criteria')
    } else {
      missing.push(`Confirm family criteria (${scheme.family_conditions.join(', ').replace(/_/g, ' ')})`)
    }
  }

  let status: EligibilityStatus
  let explanation: string
  if (failed.length > 0) {
    status = 'Not eligible based on available information'
    explanation = `Does not meet ${failed.length} criterion/criteria: ${failed[0]}`
  } else if (missing.length === 0 && satisfied.length > 0) {
    status = 'Eligible based on available information'
    explanation = `Matches all ${satisfied.length} checked criteria based on your profile.`
  } else if (satisfied.length > 0 && missing.length > 0) {
    status = 'Potentially eligible'
    explanation = `Matches ${satisfied.length} criteria; ${missing.length} detail(s) needed to confirm.`
  } else {
    status = 'Insufficient information'
    explanation = 'More profile details are needed to evaluate eligibility.'
  }

  return {
    scheme_id: scheme.id,
    status,
    satisfied_conditions: satisfied,
    failed_conditions: failed,
    missing_information: missing,
    explanation,
    scheme,
  }
}

export function evaluateAllOffline(profile: Partial<UserProfile>, schemes: Scheme[]): EligibilityResult[] {
  return schemes
    .map((s) => evaluateSchemeOffline(profile, s))
    .sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status] || b.satisfied_conditions.length - a.satisfied_conditions.length)
}

export function parseQueryOffline(query: string, baseProfile?: Partial<UserProfile>): AssistantQueryResponse & { schemesEvaluated: number } {
  const lower = query.toLowerCase()
  const extracted: Partial<UserProfile> = { ...(baseProfile || {}) }

  const ageMatch = lower.match(/\b(\d{1,2})\s*(?:-|\s)?(?:year|years|yr|yrs)\s*(?:old)?\b/) || lower.match(/\bage\s*(?:is|:)?\s*(\d{1,2})\b/)
  if (ageMatch) extracted.age = Number(ageMatch[1])

  if (lower.includes('karnataka')) extracted.state = 'Karnataka'
  else if (lower.includes('maharashtra')) extracted.state = 'Maharashtra'
  else if (lower.includes('tamil nadu')) extracted.state = 'Tamil Nadu'
  else if (lower.includes('kerala')) extracted.state = 'Kerala'

  const lakhMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)\b/)
  if (lakhMatch) {
    extracted.annual_income = Math.round(Number(lakhMatch[1]) * 100000)
  }

  if (/\b(farmer|kisan|agriculture)\b/.test(lower)) extracted.occupation = 'farmer'
  else if (/\b(student|studying|college)\b/.test(lower)) extracted.occupation = 'student'

  if (/\b(unemployed|jobless)\b/.test(lower)) extracted.employment_status = 'unemployed'
  if (/\b(woman|female|girl|widow|mother)\b/.test(lower)) extracted.gender = 'Female'
  if (/\b(rural|village)\b/.test(lower)) extracted.residence_type = 'Rural'
  if (/\b(graduate|degree)\b/.test(lower)) extracted.education_level = 'Graduate'
  if (/\bsc\b/.test(lower)) extracted.social_category = 'SC'
  else if (/\bst\b/.test(lower)) extracted.social_category = 'ST'
  else if (/\bobc\b/.test(lower)) extracted.social_category = 'OBC'

  return {
    extracted_profile: extracted,
    missing_questions: [],
    summary: 'Evaluated locally using WelFair offline deterministic rules.',
    used_llm: false,
    disclaimer: 'Offline deterministic evaluation. Connect to the internet to sync latest scheme updates.',
    results: [],
    schemesEvaluated: 0,
  }
}
