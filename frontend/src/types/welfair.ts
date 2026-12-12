export type LanguageCode = 'en' | 'hi' | 'kn' | 'ta' | 'te' | 'mr' | 'bn' | 'gu' | 'ml' | 'pa'

export interface RequiredDocument {
  name: string
  why_required: string
  where_to_obtain: string
  mandatory: boolean
}

export interface Scheme {
  id: string
  name: string
  short_name: string
  description: string
  department: string
  category: string
  level: 'Central' | 'State' | string
  state_applicability: string[]
  beneficiary_details: string
  min_age: number | null
  max_age: number | null
  income_limit: number | null
  occupations: string[]
  employment_statuses: string[]
  education_levels: string[]
  genders: string[]
  residence_types: string[]
  social_categories: string[]
  disability_required: boolean
  family_conditions: string[]
  eligibility_conditions: string[]
  benefits: string[]
  required_documents: RequiredDocument[]
  application_method: 'Online' | 'Offline' | 'Both' | string
  application_process: string[]
  official_url: string | null
  physical_office: string | null
  important_conditions: string[]
  tracking_info: string | null
  grievance_info: string | null
  official_source: string
  last_verified: string
  verification_status: string
}

export interface UserProfile {
  id?: number
  profileName: string
  isGuest: boolean
  isDemo?: boolean
  age: number | null
  state: string
  district: string
  annual_income: number | null
  occupation: string
  employment_status: string
  education_level: string
  gender: string
  residence_type: string
  social_category: string
  disability_status: boolean | null
  family_circumstances: string[]
  updatedAt: string
}

export type EligibilityStatus =
  | 'Eligible based on available information'
  | 'Potentially eligible'
  | 'Not eligible based on available information'
  | 'Insufficient information'

export interface EligibilityResult {
  scheme_id: string
  status: EligibilityStatus
  satisfied_conditions: string[]
  failed_conditions: string[]
  missing_information: string[]
  explanation: string
  scheme: Scheme
}

export interface AssistantQueryResponse {
  extracted_profile: Partial<UserProfile>
  missing_questions: string[]
  summary: string
  used_llm: boolean
  disclaimer: string
  results: EligibilityResult[]
}

export interface ApplicationProgress {
  schemeId: string
  schemeName: string
  completedSteps: number[]
  status: 'Not Started' | 'In Progress' | 'Ready to Submit' | 'Submitted'
  updatedAt: string
}

export type DocumentReadinessStatus =
  | 'Ready'
  | 'Missing'
  | 'Potentially Expired'
  | 'Manual Verification Required'
  | 'Unable to Read'

export interface DocumentRecord {
  id?: number
  docType: string
  fileName: string
  status: DocumentReadinessStatus
  extractedText: string
  detectedDates: string[]
  expiryNote: string
  uploadedAt: string
}
