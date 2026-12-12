import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AppProvider, useApp } from './contexts/AppContext'
import { useAutoTranslate } from './hooks/useAutoTranslate'
import { ApplicationsPage } from './pages/ApplicationsPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { ExplorePage } from './pages/ExplorePage'
import { HomePage } from './pages/HomePage'
import { OnboardingPage } from './pages/OnboardingPage'
import { ProfilePage } from './pages/ProfilePage'
import { SchemeDetailPage } from './pages/SchemeDetailPage'
import { SettingsPage } from './pages/SettingsPage'

const AppRoutes: React.FC = () => {
  const { ready, onboarded, language } = useApp()
  useAutoTranslate(language)

  if (!ready) {
    return (
      <div className="min-h-screen bg-[var(--wf-bg-start)] flex flex-col items-center justify-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-[var(--wf-cta-bg)] flex items-center justify-center text-[var(--wf-cta-text)] font-extrabold text-2xl animate-pulse">
          W
        </div>
        <div className="text-sm font-semibold text-[var(--wf-muted)]">Loading WelFair...</div>
      </div>
    )
  }

  if (!onboarded) {
    return (
      <Routes>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="*" element={<Navigate to="/onboarding" replace />} />
      </Routes>
    )
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/schemes/:id" element={<SchemeDetailPage />} />
        <Route path="/applications" element={<ApplicationsPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  )
}

export default App
