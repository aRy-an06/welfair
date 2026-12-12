import Dexie, { type Table } from 'dexie'
import type {
  ApplicationProgress,
  DocumentRecord,
  Scheme,
  UserProfile,
} from '../types/welfair'

export interface SavedSchemeRecord {
  schemeId: string
  scheme: Scheme
  savedAt: string
}

class WelFairDatabase extends Dexie {
  profiles!: Table<UserProfile, number>
  savedSchemes!: Table<SavedSchemeRecord, string>
  applications!: Table<ApplicationProgress, string>
  documents!: Table<DocumentRecord, number>
  cachedSchemes!: Table<Scheme, string>

  constructor() {
    super('WelFairLocalDB')
    this.version(1).stores({
      profiles: '++id, profileName, isGuest',
      savedSchemes: 'schemeId, savedAt',
      applications: 'schemeId, status, updatedAt',
      documents: '++id, docType, status, uploadedAt',
      cachedSchemes: 'id, category, level',
    })
  }
}

export const db = new WelFairDatabase()

export async function clearAllLocalData(): Promise<void> {
  await Promise.all([
    db.profiles.clear(),
    db.savedSchemes.clear(),
    db.applications.clear(),
    db.documents.clear(),
  ])
  localStorage.removeItem('welfair_onboarded')
  localStorage.removeItem('welfair_language')
}
