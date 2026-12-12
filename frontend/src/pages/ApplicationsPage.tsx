import React from 'react'
import { ArrowRight, Bookmark, CheckCircle2, ClipboardList, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'

export const ApplicationsPage: React.FC = () => {
  const { savedSchemes, toggleSaveScheme, applications } = useApp()
  const navigate = useNavigate()

  return (
    <div className="space-y-7 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--wf-text)] tracking-tight">Applications</h1>
        <p className="text-xs sm:text-sm text-[var(--wf-muted)] mt-1">Available offline on this device.</p>
      </div>

      {/* Active Roadmaps */}
      <section className="space-y-3">
        <h2 className="font-bold text-base flex items-center gap-2 text-[var(--wf-text)]">
          <ClipboardList className="w-4 h-4 text-[var(--wf-muted)]" />
          <span>Active Roadmaps ({applications.length})</span>
        </h2>

        {applications.length === 0 ? (
          <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[var(--wf-muted)]">No active roadmaps yet.</p>
            <button
              onClick={() => navigate('/explore')}
              className="shrink-0 bg-[var(--wf-cta-bg)] hover:bg-[var(--wf-cta-hover)] text-[var(--wf-cta-text)] text-xs font-bold px-4 py-2 rounded-lg wf-btn-press"
            >
              Find Schemes
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => {
              const pct = Math.round((app.completedSteps.length / 6) * 100)
              return (
                <div
                  key={app.schemeId}
                  onClick={() => navigate(`/schemes/${app.schemeId}`)}
                  className="bg-gradient-to-br from-[var(--wf-surface)] to-[var(--wf-surface-alt)] border border-[var(--wf-border)] hover:border-[var(--wf-border-strong)] rounded-xl p-4 sm:p-5 cursor-pointer wf-card-interactive space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm sm:text-base text-[var(--wf-text)]">{app.schemeName}</div>
                      <div className="flex items-center gap-2 text-xs text-[var(--wf-muted)] mt-1">
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--wf-text)]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {app.completedSteps.length}/6 Steps
                        </span>
                        <span>· {app.status}</span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--wf-text)] shrink-0">
                      Continue
                      <ArrowRight className="w-4 h-4 text-[var(--wf-muted)]" />
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-[var(--wf-pill-bg)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--wf-cta-bg)] rounded-full transition-[width] duration-500 ease-out"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Saved Schemes */}
      <section className="space-y-3">
        <h2 className="font-bold text-base flex items-center gap-2 text-[var(--wf-text)]">
          <Bookmark className="w-4 h-4 text-[var(--wf-muted)]" />
          <span>Saved Schemes ({savedSchemes.length})</span>
        </h2>

        {savedSchemes.length === 0 ? (
          <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[var(--wf-muted)]">No saved schemes yet.</p>
            <button
              onClick={() => navigate('/explore')}
              className="shrink-0 border border-[var(--wf-border-strong)] text-[var(--wf-text)] hover:bg-[var(--wf-pill-bg)] text-xs font-bold px-4 py-2 rounded-lg wf-btn-press"
            >
              Browse Schemes
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedSchemes.map(({ scheme }) => (
              <div
                key={scheme.id}
                className="bg-[var(--wf-surface)] border border-[var(--wf-border)] hover:border-[var(--wf-border-strong)] rounded-xl p-4 flex items-center justify-between gap-3 transition-colors"
              >
                <div onClick={() => navigate(`/schemes/${scheme.id}`)} className="cursor-pointer flex-1 min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--wf-muted)]">
                    {scheme.level} · {scheme.category}
                  </div>
                  <div className="font-bold text-sm sm:text-base text-[var(--wf-text)] mt-0.5 truncate">{scheme.name}</div>
                </div>
                <button
                  onClick={() => toggleSaveScheme(scheme)}
                  aria-label="Remove saved scheme"
                  className="p-2 text-[var(--wf-muted)] hover:text-rose-400 rounded-lg wf-btn-press"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
