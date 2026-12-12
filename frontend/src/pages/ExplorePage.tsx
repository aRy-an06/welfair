import React, { useEffect, useMemo, useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { SchemeCard } from '../components/SchemeCard'
import { useApp } from '../contexts/AppContext'
import { SCHEME_CATEGORIES } from '../data/demoData'
import { evaluateEligibility } from '../services/api'
import type { EligibilityResult } from '../types/welfair'

export const ExplorePage: React.FC = () => {
  const { profile } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [category, setCategory] = useState(searchParams.get('category') || 'All')
  const [level, setLevel] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [results, setResults] = useState<EligibilityResult[]>([])
  const [fromOffline, setFromOffline] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    evaluateEligibility(profile)
      .then(({ results: evalResults, fromOfflineCache }) => {
        setResults(evalResults)
        setFromOffline(fromOfflineCache)
      })
      .finally(() => setLoading(false))
  }, [profile])

  const filtered = useMemo(() => {
    const qNorm = query.trim().toLowerCase()
    return results.filter((r) => {
      const s = r.scheme
      if (category !== 'All' && s.category !== category) return false
      if (level !== 'All' && s.level !== level) return false
      if (statusFilter === 'EligibleOnly' && r.status !== 'Eligible based on available information') return false
      if (
        statusFilter === 'EligibleOrPotential' &&
        r.status !== 'Eligible based on available information' &&
        r.status !== 'Potentially eligible'
      ) {
        return false
      }
      if (qNorm) {
        const hay = `${s.name} ${s.short_name} ${s.description} ${s.category} ${s.department} ${s.benefits.join(' ')}`.toLowerCase()
        if (!hay.includes(qNorm)) return false
      }
      return true
    })
  }, [results, query, category, level, statusFilter])

  const hasActiveFilters = Boolean(query.trim()) || category !== 'All' || level !== 'All' || statusFilter !== 'All'

  const resetFilters = () => {
    setQuery('')
    setCategory('All')
    setLevel('All')
    setStatusFilter('All')
    setSearchParams({})
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--wf-text)] tracking-tight">Explore Schemes</h1>
          <p className="text-xs sm:text-sm text-[var(--wf-muted)] mt-1 flex items-center gap-1">
            {loading ? (
              <span key="loading">Loading...</span>
            ) : (
              <span key="loaded" className="inline-flex items-center gap-1">
                <span className="tabular-nums">{filtered.length}</span>
                <span>/</span>
                <span className="tabular-nums">{results.length}</span>
                <span>schemes</span>
              </span>
            )}
          </p>
        </div>
        {fromOffline && (
          <span className="wf-status-potential text-xs font-semibold border px-3 py-1 rounded-lg self-start">
            Offline Cache
          </span>
        )}
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-gradient-to-br from-[var(--wf-surface)] to-[var(--wf-surface-alt)] border border-[var(--wf-border)] rounded-xl p-4 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--wf-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSearchParams((prev) => {
                if (e.target.value) prev.set('q', e.target.value)
                else prev.delete('q')
                return prev
              })
            }}
            placeholder="Search schemes or benefits..."
            className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] focus:border-[var(--wf-border-strong)] rounded-lg pl-10 pr-9 py-2.5 text-sm text-[var(--wf-text)] placeholder-[var(--wf-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--wf-muted)] hover:text-[var(--wf-text)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['All', ...SCHEME_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold border wf-btn-press ${
                category === cat
                  ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] border-[var(--wf-cta-bg)]'
                  : 'bg-[var(--wf-surface-inset)] text-[var(--wf-muted)] border-[var(--wf-border)] hover:text-[var(--wf-text)]'
              }`}
            >
              {cat === 'All' ? 'All' : cat}
            </button>
          ))}
        </div>

        {/* Secondary Level & Status Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--wf-border)]">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[var(--wf-muted)]" />
            <select
              aria-label="Filter by government level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="text-xs font-semibold bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3 py-1.5 text-[var(--wf-text)]"
            >
              <option value="All">Central &amp; State</option>
              <option value="Central">Central</option>
              <option value="State">Karnataka State</option>
            </select>

            <select
              aria-label="Filter by eligibility status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs font-semibold bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3 py-1.5 text-[var(--wf-text)]"
            >
              <option value="All">All Statuses</option>
              <option value="EligibleOrPotential">Eligible &amp; Potential</option>
              <option value="EligibleOnly">Eligible Only</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button type="button" onClick={resetFilters} className="text-xs font-bold text-[var(--wf-text)] underline">
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-5 h-40 animate-pulse" />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((res) => (
            <SchemeCard key={res.scheme_id} scheme={res.scheme} eligibility={res} />
          ))}
        </div>
      ) : (
        <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-8 text-center space-y-2.5">
          <p className="text-sm font-semibold text-[var(--wf-text)]">No matching schemes.</p>
          <button onClick={resetFilters} className="text-xs font-bold text-[var(--wf-muted)] hover:text-[var(--wf-text)] underline">
            Show all
          </button>
        </div>
      )}
    </div>
  )
}
