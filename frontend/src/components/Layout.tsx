import React from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BookmarkCheck,
  Download,
  FileCheck2,
  Home,
  Moon,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  WifiOff,
} from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { usePwaInstall } from '../hooks/usePwaInstall'
import { useScrollMotion } from '../hooks/useScrollMotion'
import { SUPPORTED_LANGUAGES, t } from '../utils/i18n'
import type { LanguageCode } from '../types/welfair'

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, toggleTheme, language, setLanguage, isOnline, autoLocalizedLabel, dismissAutoLocalized } = useApp()
  const { canPromptInstall, promptInstall, needRefresh, updateApp, dismissRefresh } = usePwaInstall()
  const scrollTargetRef = useScrollMotion()
  const navigate = useNavigate()
  const location = useLocation()

  const navItems = [
    { to: '/', label: t(language, 'navHome'), icon: Home },
    { to: '/explore', label: t(language, 'navExplore'), icon: Search },
    { to: '/applications', label: t(language, 'navApplications'), icon: BookmarkCheck },
    { to: '/documents', label: t(language, 'navDocuments'), icon: FileCheck2 },
    { to: '/profile', label: t(language, 'navProfile'), icon: User },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-[var(--wf-bg-start)] via-[var(--wf-bg-mid)] to-[var(--wf-bg-end)] text-[var(--wf-text)] flex flex-col md:flex-row transition-colors duration-300">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-gradient-to-b from-[var(--wf-sidebar-top)] to-[var(--wf-sidebar-bottom)] border-r border-[var(--wf-border)] z-30 transition-colors duration-300">
        <div
          onClick={() => navigate('/')}
          className="px-5 py-5 border-b border-[var(--wf-border)] flex items-center gap-3 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-lg bg-[var(--wf-cta-bg)] flex items-center justify-center text-[var(--wf-cta-text)] font-extrabold text-base">
            W
          </div>
          <span className="font-extrabold text-lg text-[var(--wf-text)] tracking-tight">WelFair</span>
        </div>

        <nav aria-label="Main Navigation" className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-colors wf-btn-press ${
                    isActive
                      ? 'bg-[var(--wf-pill-bg)] text-[var(--wf-text)] font-bold border-l-2 border-[var(--wf-text)]'
                      : 'text-[var(--wf-muted)] font-medium hover:bg-[var(--wf-pill-bg)]/60 hover:text-[var(--wf-text)]'
                  }`
                }
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span data-no-translate={language === 'en' || language === 'hi' || language === 'kn' ? 'true' : undefined}>
                  {item.label}
                </span>
              </NavLink>
            )
          })}

          <div className="pt-3 mt-3 border-t border-[var(--wf-border)]">
            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-colors wf-btn-press ${
                  isActive
                    ? 'bg-[var(--wf-pill-bg)] text-[var(--wf-text)] font-bold border-l-2 border-[var(--wf-text)]'
                    : 'text-[var(--wf-muted)] font-medium hover:bg-[var(--wf-pill-bg)]/60 hover:text-[var(--wf-text)]'
                }`
              }
            >
              <Settings className="w-[18px] h-[18px] shrink-0" />
              <span>Privacy &amp; Settings</span>
            </NavLink>
          </div>
        </nav>

        <div className="p-4 border-t border-[var(--wf-border)]">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--wf-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--wf-text)] shrink-0" />
            <span>Private &amp; Local-First</span>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 md:pl-60 flex flex-col min-h-screen pb-20 md:pb-8">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-20 bg-[var(--wf-bg-start)]/90 backdrop-blur-md border-b border-[var(--wf-border)] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 transition-colors duration-300">
          <div className="flex items-center gap-2.5 md:hidden">
            <div className="w-8 h-8 rounded-lg bg-[var(--wf-cta-bg)] flex items-center justify-center text-[var(--wf-cta-text)] font-extrabold text-sm">
              W
            </div>
            <span className="font-extrabold text-base text-[var(--wf-text)] tracking-tight">WelFair</span>
          </div>

          <div className="hidden md:block text-xs font-medium text-[var(--wf-muted)]">
            Welfare Discovery &amp; Readiness
          </div>

          <div className="flex items-center gap-2">
            {canPromptInstall && (
              <button
                onClick={promptInstall}
                className="flex items-center gap-1.5 bg-[var(--wf-cta-bg)] hover:bg-[var(--wf-cta-hover)] text-[var(--wf-cta-text)] text-xs font-bold px-3 py-1.5 rounded-lg wf-btn-press"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t(language, 'installApp')}</span>
                <span className="sm:hidden">Install</span>
              </button>
            )}

            <select
              aria-label="Select Language"
              data-no-translate="true"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="text-xs font-semibold bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-lg px-2.5 py-1.5 text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeLabel}
                </option>
              ))}
            </select>

            {/* Theme Toggle Switch (Top-Right Corner) */}
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'light'}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[var(--wf-surface)] border border-[var(--wf-border)] hover:border-[var(--wf-border-strong)] text-xs font-bold text-[var(--wf-text)] wf-btn-press"
              title={theme === 'light' ? 'Light theme' : 'Dark theme'}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                  theme === 'light'
                    ? 'bg-[#205A61] text-[#EAD7D5]'
                    : 'bg-[#E6E7E9] text-[#171A21]'
                }`}
              >
                {theme === 'light' ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
              </span>
              <span className="hidden sm:inline text-[11px]">
                {theme === 'light' ? 'Light' : 'Dark'}
              </span>
            </button>

            <button
              onClick={() => navigate('/settings')}
              aria-label="Settings and Privacy"
              className="md:hidden p-2 rounded-lg bg-[var(--wf-surface)] border border-[var(--wf-border)] text-[var(--wf-muted)] hover:text-[var(--wf-text)] wf-btn-press"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Notifications */}
        {autoLocalizedLabel && (
          <div className="bg-[var(--wf-surface)] border-b border-[var(--wf-border)] text-[var(--wf-text)] px-4 sm:px-6 py-2 text-xs sm:text-sm flex items-center justify-between gap-2">
            <span>
              Language: <strong>{autoLocalizedLabel}</strong>
            </span>
            <button onClick={dismissAutoLocalized} className="text-xs font-bold text-[var(--wf-muted)] hover:text-[var(--wf-text)] underline shrink-0">
              Dismiss
            </button>
          </div>
        )}

        {!isOnline && (
          <div className="bg-amber-500/15 border-b border-amber-400/30 text-[var(--wf-text)] px-4 sm:px-6 py-2 text-xs sm:text-sm flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t(language, 'offlineBanner')}</span>
          </div>
        )}

        {needRefresh && (
          <div className="bg-[var(--wf-surface)] border-b border-[var(--wf-border)] text-[var(--wf-text)] px-4 sm:px-6 py-2 text-xs sm:text-sm flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>Update available.</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={updateApp}
                className="bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] px-3 py-1 rounded-lg text-xs font-bold wf-btn-press"
              >
                Update
              </button>
              <button onClick={dismissRefresh} className="text-xs text-[var(--wf-muted)] underline">
                Later
              </button>
            </div>
          </div>
        )}

        <main
          ref={scrollTargetRef}
          key={location.pathname}
          className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 wf-page-enter wf-scroll-shell"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Bottom Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 bg-[var(--wf-surface)]/95 backdrop-blur-md border-t border-[var(--wf-border)] z-30 flex items-center justify-around px-1 py-1.5 transition-colors duration-300"
      >
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center min-w-[60px] py-1 px-2 rounded-lg text-[11px] transition-colors ${
                  isActive ? 'text-[var(--wf-text)] font-bold' : 'text-[var(--wf-muted)] font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className={`px-2.5 py-1 rounded-full transition-colors ${isActive ? 'bg-[var(--wf-pill-bg)]' : ''}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    data-no-translate={language === 'en' || language === 'hi' || language === 'kn' ? 'true' : undefined}
                    className="mt-0.5 truncate"
                  >
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
