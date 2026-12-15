import { useState } from 'react'
import { contactLawyer, suggestLawyers } from '../lib/api'
import type { CaseType } from '../types/documents/types'
import type { LawyerCard } from '../types/lawyers/types'
import { errorMessage } from '../lib/errors'

const MATCH: Record<LawyerCard['match'], string> = {
  PINCODE: 'Your PIN code',
  CITY: 'Your city',
  STATE: 'Your state',
}

export function Stars({ value }: { value: number }) {
  return (
    <span aria-label={`${value} out of 5`} className="text-gilt">
      {[1, 2, 3, 4, 5].map((i) => <span key={i}>{i <= Math.round(value) ? '★' : '☆'}</span>)}
    </span>
  )
}

/** "Suggest lawyers" button; then up to 5 lawyers near the user, each with a direct call button. */
export default function LawyerSuggestions({ caseId, caseType }: { caseId?: string; caseType: CaseType }) {
  const [lawyers, setLawyers] = useState<LawyerCard[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setBusy(true)
    setError(null)
    try {
      setLawyers(await suggestLawyers(caseId, caseType))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  // Record the call, but never block the dialer on it.
  const call = (l: LawyerCard) => { contactLawyer(l.id, caseId).catch(() => {}) }

  return (
    <section className="mt-10 border border-rule/30 bg-white/60 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xl">Need a lawyer for this {caseType === 'CIVIL' ? 'civil' : 'criminal'} case?</h3>
          <p className="text-sm text-ink/60">Lawyers near your PIN code first, then your city. Ratings come only from users who called them.</p>
        </div>
        {!lawyers && (
          <button onClick={load} disabled={busy} className="bg-ink px-6 py-2 font-medium text-parchment hover:bg-rule disabled:opacity-40">
            {busy ? 'Finding…' : 'Suggest lawyers'}
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-gap-red">{error}</p>}
      {lawyers?.length === 0 && (
        <p className="mt-4 text-sm text-ink/60">No listed lawyers near you yet for this kind of case.</p>
      )}
      {lawyers && lawyers.length > 0 && (
        <ol className="mt-4 space-y-3">
          {lawyers.map((l, i) => (
            <li key={l.id} className="grid gap-3 border border-rule/20 bg-parchment/60 p-4 sm:grid-cols-[1fr_auto]">
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm text-ink/40">{i + 1}.</span>
                  <span className="font-serif text-lg font-semibold">{l.name}</span>
                  <span className="bg-gilt/30 px-2 py-0.5 text-[11px] uppercase tracking-widest">{MATCH[l.match]}</span>
                </div>
                <p className="text-sm text-ink/70">{l.address}, {l.city} {l.pincode}</p>
                <p className="mt-1 text-sm">
                  {l.experienceYears} yrs experience · {l.highCourtCases} High Court cases · {l.supremeCourtCases} Supreme Court cases
                </p>
                <p className="mt-1 text-sm">
                  {l.rating == null
                    ? <span className="text-ink/50">No ratings yet</span>
                    : <><Stars value={l.rating} /> <span className="ml-1">{l.rating.toFixed(1)}</span> <span className="text-ink/50">({l.ratingCount} rating{l.ratingCount === 1 ? '' : 's'})</span></>}
                </p>
              </div>
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <span className="font-mono text-sm">{l.phone}</span>
                <a href={`tel:${l.phone}`} onClick={() => call(l)}
                  className="bg-safe px-5 py-2 text-sm font-medium text-white hover:opacity-90">
                  Call
                </a>
              </div>
            </li>
          ))}
        </ol>
      )}
      {lawyers && (
        <p className="mt-4 text-xs text-ink/50">
          Lawyers are verified by us before they are listed. Listing does not change the order: that comes from your location and user ratings.
        </p>
      )}
    </section>
  )
}
