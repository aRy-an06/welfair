import React, { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { DEMO_PROFILES } from '../data/demoData'
import type { UserProfile } from '../types/welfair'

const FAMILY_OPTIONS = [
  { id: 'bpl_or_ration_card', label: 'BPL / Antyodaya / Ration Card' },
  { id: 'female_head_of_household', label: 'Woman head of household' },
  { id: 'senior_citizen', label: 'Senior citizen (60+ / 65+)' },
]

export const ProfilePage: React.FC = () => {
  const { profile, saveProfile, loadDemoProfile } = useApp()
  const [form, setForm] = useState<UserProfile>(profile)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [savedBanner, setSavedBanner] = useState(false)

  useEffect(() => {
    setForm(profile)
  }, [profile])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    await saveProfile({ ...form, isGuest: false, isDemo: false })
    setSavedBanner(true)
    setTimeout(() => setSavedBanner(false), 3000)
  }

  const toggleCircumstance = (id: string) => {
    const current = new Set(form.family_circumstances || [])
    if (current.has(id)) current.delete(id)
    else current.add(id)
    setForm({ ...form, family_circumstances: Array.from(current) })
  }

  const stepPct = Math.round((step / 3) * 100)

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--wf-text)] tracking-tight">Profile</h1>
        <p className="text-xs sm:text-sm text-[var(--wf-muted)] mt-1">
          Optional details stored locally. Never asks for Aadhaar or bank passwords.
        </p>
      </div>

      {/* Demo Switcher */}
      <div className="bg-[var(--wf-surface)] border border-[var(--wf-border)] rounded-xl p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)]">
          <Sparkles className="w-3.5 h-3.5 text-[var(--wf-text)]" />
          <span>Demo Profiles (Fictional)</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {DEMO_PROFILES.map((demo, idx) => (
            <button
              key={demo.profileName}
              type="button"
              onClick={() => loadDemoProfile(idx)}
              className="text-xs px-3 py-2 rounded-lg border border-[var(--wf-border)] bg-[var(--wf-surface-inset)]/60 hover:border-[var(--wf-border-strong)] font-semibold text-[var(--wf-text)] wf-btn-press"
            >
              {demo.profileName.split(' (')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Stepper */}
      <div className="space-y-3">
        <div className="w-full h-1.5 bg-[var(--wf-pill-bg)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--wf-cta-bg)] rounded-full transition-[width] duration-300 ease-out"
            style={{ width: `${stepPct}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { num: 1 as const, label: '1. Basics' },
            { num: 2 as const, label: '2. Income & Work' },
            { num: 3 as const, label: '3. Category' },
          ].map((tab) => (
            <button
              key={tab.num}
              type="button"
              onClick={() => setStep(tab.num)}
              className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold border wf-btn-press ${
                step === tab.num
                  ? 'bg-[var(--wf-cta-bg)] text-[var(--wf-cta-text)] border-[var(--wf-cta-bg)]'
                  : 'bg-[var(--wf-surface)] text-[var(--wf-muted)] border-[var(--wf-border)] hover:text-[var(--wf-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-gradient-to-br from-[var(--wf-surface)] to-[var(--wf-surface-alt)] border border-[var(--wf-border)] rounded-xl p-5 sm:p-6 space-y-5">
        {step === 1 && (
          <div className="space-y-4 wf-fade-up">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                Name
              </label>
              <input
                type="text"
                value={form.profileName}
                onChange={(e) => setForm({ ...form, profileName: e.target.value })}
                className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                placeholder="Guest Citizen"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                  Age (Years)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={form.age ?? ''}
                  onChange={(e) => setForm({ ...form, age: e.target.value ? Number(e.target.value) : null })}
                  className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                  placeholder="45"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                  State
                </label>
                <select
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                >
                  <option value="">Select State</option>
                  <option value="Karnataka">Karnataka</option>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Tamil Nadu">Tamil Nadu</option>
                  <option value="Kerala">Kerala</option>
                  <option value="Andhra Pradesh">Andhra Pradesh</option>
                  <option value="Telangana">Telangana</option>
                  <option value="Delhi">Delhi</option>
                  <option value="Uttar Pradesh">Uttar Pradesh</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                  District
                </label>
                <input
                  type="text"
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                  placeholder="Mandya"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                  Residence
                </label>
                <select
                  value={form.residence_type}
                  onChange={(e) => setForm({ ...form, residence_type: e.target.value })}
                  className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                >
                  <option value="">Skip</option>
                  <option value="Rural">Rural</option>
                  <option value="Urban">Urban</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 wf-fade-up">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                Annual Family Income (Rs.)
              </label>
              <input
                type="number"
                min={0}
                value={form.annual_income ?? ''}
                onChange={(e) => setForm({ ...form, annual_income: e.target.value ? Number(e.target.value) : null })}
                className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                placeholder="150000"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                  Occupation
                </label>
                <select
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                  className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                >
                  <option value="">Skip</option>
                  <option value="farmer">Farmer</option>
                  <option value="student">Student</option>
                  <option value="unorganised_worker">Unorganised Worker</option>
                  <option value="salaried">Salaried</option>
                  <option value="business">Self-Employed</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                  Employment Status
                </label>
                <select
                  value={form.employment_status}
                  onChange={(e) => setForm({ ...form, employment_status: e.target.value })}
                  className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                >
                  <option value="">Skip</option>
                  <option value="employed">Employed</option>
                  <option value="self-employed">Self-Employed</option>
                  <option value="unemployed">Unemployed</option>
                  <option value="student">Student</option>
                  <option value="retired">Retired</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                Education
              </label>
              <select
                value={form.education_level}
                onChange={(e) => setForm({ ...form, education_level: e.target.value })}
                className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
              >
                <option value="">Skip</option>
                <option value="Primary">Primary</option>
                <option value="Secondary (10th)">Secondary (10th)</option>
                <option value="Higher Secondary (11-12)">Higher Secondary (11-12)</option>
                <option value="Diploma">Diploma / ITI</option>
                <option value="Graduate">Graduate</option>
                <option value="Postgraduate">Postgraduate</option>
              </select>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 wf-fade-up">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                  Gender
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                >
                  <option value="">Skip</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)] mb-1.5">
                  Social Category
                </label>
                <select
                  value={form.social_category}
                  onChange={(e) => setForm({ ...form, social_category: e.target.value })}
                  className="w-full bg-[var(--wf-surface-inset)] border border-[var(--wf-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--wf-text)] focus:outline-none focus:border-[var(--wf-border-strong)]"
                >
                  <option value="">Skip</option>
                  <option value="General">General</option>
                  <option value="EWS">EWS</option>
                  <option value="OBC">OBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--wf-muted)]">
                Circumstances
              </label>
              <div className="space-y-2 bg-[var(--wf-surface-inset)]/55 border border-[var(--wf-border)] rounded-lg p-3.5">
                {FAMILY_OPTIONS.map((opt) => (
                  <label key={opt.id} className="flex items-center gap-2.5 text-sm cursor-pointer text-[var(--wf-text)]">
                    <input
                      type="checkbox"
                      checked={(form.family_circumstances || []).includes(opt.id)}
                      onChange={() => toggleCircumstance(opt.id)}
                      className="w-4 h-4 accent-[var(--wf-cta-bg)]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-[var(--wf-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--wf-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--wf-text)]" />
            <span>Saved locally</span>
          </div>

          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as 1 | 2 | 3)}
                className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-lg border border-[var(--wf-border)] text-xs font-bold text-[var(--wf-text)] wf-btn-press"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            {step < 3 && (
              <button
                type="button"
                onClick={() => setStep((step + 1) as 1 | 2 | 3)}
                className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-lg border border-[var(--wf-border-strong)] text-xs font-bold text-[var(--wf-text)] wf-btn-press"
              >
                Next
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[var(--wf-cta-bg)] hover:bg-[var(--wf-cta-hover)] text-[var(--wf-cta-text)] text-sm font-bold wf-btn-press"
            >
              Save Profile
            </button>
          </div>
        </div>

        {savedBanner && (
          <div className="wf-status-eligible border flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-lg wf-fade-up">
            <CheckCircle2 className="w-4 h-4" />
            <span>Saved locally.</span>
          </div>
        )}
      </form>
    </div>
  )
}
