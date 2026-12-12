import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { DEMO_PROFILES, EMPTY_GUEST_PROFILE } from '../data/demoData'
import { clearAllLocalData, db, type SavedSchemeRecord } from '../database/db'
import type {
  ApplicationProgress,
  DocumentReadinessStatus,
  DocumentRecord,
  LanguageCode,
  Scheme,
  UserProfile,
} from '../types/welfair'

interface AppContextValue {
  ready: boolean
  theme: 'dark' | 'light'
  toggleTheme: () => void
  language: LanguageCode
  setLanguage: (lang: LanguageCode) => void
  onboarded: boolean
  completeOnboarding: () => void
  profile: UserProfile
  saveProfile: (next: UserProfile) => Promise<void>
  loadDemoProfile: (index: number) => Promise<void>
  savedSchemes: SavedSchemeRecord[]
  isSchemeSaved: (schemeId: string) => boolean
  toggleSaveScheme: (scheme: Scheme) => Promise<void>
  applications: ApplicationProgress[]
  toggleRoadmapStep: (scheme: Scheme, stepNumber: number, totalSteps: number) => Promise<void>
  documents: DocumentRecord[]
  addDocumentRecord: (doc: Omit<DocumentRecord, 'id'>) => Promise<void>
  updateDocumentStatus: (id: number, status: DocumentReadinessStatus) => Promise<void>
  deleteDocumentRecord: (id: number) => Promise<void>
  resetAllData: () => Promise<void>
  isOnline: boolean
  autoLocalizedLabel: string | null
  notifyDetectedLanguage: (lang: LanguageCode) => void
  dismissAutoLocalized: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const stored = localStorage.getItem('welfair_theme')
    return stored === 'light' ? 'light' : 'dark'
  })
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const stored = localStorage.getItem('welfair_language') as LanguageCode | null
    const valid: LanguageCode[] = ['en', 'hi', 'kn', 'ta', 'te', 'mr', 'bn', 'gu', 'ml', 'pa']
    return stored && valid.includes(stored) ? stored : 'en'
  })
  const [onboarded, setOnboarded] = useState<boolean>(() => localStorage.getItem('welfair_onboarded') === 'true')
  const [profile, setProfile] = useState<UserProfile>(EMPTY_GUEST_PROFILE)
  const [savedSchemes, setSavedSchemes] = useState<SavedSchemeRecord[]>([])
  const [applications, setApplications] = useState<ApplicationProgress[]>([])
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [autoLocalizedLabel, setAutoLocalizedLabel] = useState<string | null>(null)

  const refreshLocalState = useCallback(async () => {
    const [profiles, saved, apps, docs] = await Promise.all([
      db.profiles.toArray(),
      db.savedSchemes.toArray(),
      db.applications.toArray(),
      db.documents.toArray(),
    ])
    if (profiles.length > 0) {
      setProfile(profiles[0])
    } else {
      setProfile(EMPTY_GUEST_PROFILE)
    }
    setSavedSchemes(saved)
    setApplications(apps)
    setDocuments(docs)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#EAD7D5' : '#171A21')
    }
    localStorage.setItem('welfair_theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))

  useEffect(() => {
    refreshLocalState().finally(() => setReady(true))
  }, [refreshLocalState])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang)
    localStorage.setItem('welfair_language', lang)
  }

  const notifyDetectedLanguage = (lang: LanguageCode) => {
    setLanguage(lang)
    const names: Record<LanguageCode, string> = {
      en: 'English',
      hi: 'हिन्दी (Hindi)',
      kn: 'ಕನ್ನಡ (Kannada)',
      ta: 'தமிழ் (Tamil)',
      te: 'తెలుగు (Telugu)',
      mr: 'मराठी (Marathi)',
      bn: 'বাংলা (Bengali)',
      gu: 'ગુજરાતી (Gujarati)',
      ml: 'മലയാളം (Malayalam)',
      pa: 'ਪੰਜਾਬੀ (Punjabi)',
    }
    setAutoLocalizedLabel(names[lang] || lang)
  }

  const dismissAutoLocalized = () => setAutoLocalizedLabel(null)

  const completeOnboarding = () => {
    setOnboarded(true)
    localStorage.setItem('welfair_onboarded', 'true')
  }

  const saveProfile = async (next: UserProfile) => {
    const updated: UserProfile = {
      ...next,
      updatedAt: new Date().toISOString(),
    }
    await db.profiles.clear()
    const id = await db.profiles.add(updated)
    setProfile({ ...updated, id })
  }

  const loadDemoProfile = async (index: number) => {
    const chosen = DEMO_PROFILES[index] ?? DEMO_PROFILES[0]
    await saveProfile({ ...chosen, updatedAt: new Date().toISOString() })
  }

  const isSchemeSaved = (schemeId: string) => savedSchemes.some((s) => s.schemeId === schemeId)

  const toggleSaveScheme = async (scheme: Scheme) => {
    const exists = await db.savedSchemes.get(scheme.id)
    if (exists) {
      await db.savedSchemes.delete(scheme.id)
    } else {
      await db.savedSchemes.put({
        schemeId: scheme.id,
        scheme,
        savedAt: new Date().toISOString(),
      })
    }
    setSavedSchemes(await db.savedSchemes.toArray())
  }

  const toggleRoadmapStep = async (scheme: Scheme, stepNumber: number, totalSteps: number) => {
    const existing = await db.applications.get(scheme.id)
    const currentSteps = new Set(existing?.completedSteps ?? [])
    if (currentSteps.has(stepNumber)) {
      currentSteps.delete(stepNumber)
    } else {
      currentSteps.add(stepNumber)
    }
    const nextSteps = Array.from(currentSteps).sort((a, b) => a - b)
    let status: ApplicationProgress['status'] = 'Not Started'
    if (nextSteps.length >= totalSteps) status = 'Submitted'
    else if (nextSteps.length >= totalSteps - 1) status = 'Ready to Submit'
    else if (nextSteps.length > 0) status = 'In Progress'

    const record: ApplicationProgress = {
      schemeId: scheme.id,
      schemeName: scheme.short_name || scheme.name,
      completedSteps: nextSteps,
      status,
      updatedAt: new Date().toISOString(),
    }
    await db.applications.put(record)
    setApplications(await db.applications.toArray())
  }

  const addDocumentRecord = async (doc: Omit<DocumentRecord, 'id'>) => {
    await db.documents.add(doc)
    setDocuments(await db.documents.toArray())
  }

  const updateDocumentStatus = async (id: number, status: DocumentReadinessStatus) => {
    await db.documents.update(id, { status })
    setDocuments(await db.documents.toArray())
  }

  const deleteDocumentRecord = async (id: number) => {
    await db.documents.delete(id)
    setDocuments(await db.documents.toArray())
  }

  const resetAllData = async () => {
    await clearAllLocalData()
    setOnboarded(false)
    setLanguageState('en')
    await refreshLocalState()
  }

  return (
    <AppContext.Provider
      value={{
        ready,
        theme,
        toggleTheme,
        language,
        setLanguage,
        onboarded,
        completeOnboarding,
        profile,
        saveProfile,
        loadDemoProfile,
        savedSchemes,
        isSchemeSaved,
        toggleSaveScheme,
        applications,
        toggleRoadmapStep,
        documents,
        addDocumentRecord,
        updateDocumentStatus,
        deleteDocumentRecord,
        resetAllData,
        isOnline,
        autoLocalizedLabel,
        notifyDetectedLanguage,
        dismissAutoLocalized,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
