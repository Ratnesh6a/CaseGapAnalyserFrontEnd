import { useEffect, useState } from 'react'
import {
  COURTS, acknowledge, addCase, courtLabel, editCase, listCases, markSeen, refreshCase, removeCase, trackerAvailable,
  type Court, type TrackedCase,
} from '../../lib/trackerApi'
import { errorMessage } from '../../lib/errors'
import CaptchaStep from './CaptchaStep'

const fmtDate = (iso?: string | null) =>
  iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—'

const fmtMoment = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''

/** "Today", "Tomorrow", "In 5 days", "Passed 2 days ago" (India dates). */
function countdown(iso: string): { text: string; tone: string } {
  const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }))
  const days = Math.round((new Date(iso.slice(0, 10)).getTime() - today.getTime()) / 86_400_000)
  if (days === 0) return { text: 'Today', tone: 'text-gap-red' }
  if (days === 1) return { text: 'Tomorrow', tone: 'text-gap-red' }
  if (days > 1) return { text: `In ${days} days`, tone: days <= 7 ? 'text-gilt' : 'text-safe' }
  return { text: `Passed ${-days} day${days === -1 ? '' : 's'} ago: refresh for the new date`, tone: 'text-ink/60' }
}

const number = (c: TrackedCase) =>
  c.ref.court === 'SUPREME_COURT' ? `Diary No. ${c.ref.diaryNo}/${c.ref.diaryYear}` : `CNR ${c.ref.cnr}`

export default function TrackerPage() {
  const [cases, setCases] = useState<TrackedCase[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const load = async () => {
    try {
      setCases(await listCases())
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  useEffect(() => { if (trackerAvailable) load() }, [])

  const replace = (c: TrackedCase) => setCases((list) => (list ?? []).map((x) => (x.id === c.id ? c : x)))

  if (!trackerAvailable) {
    return <p className="py-24 text-center text-ink/60">The case tracker needs the backend (set VITE_API_URL).</p>
  }

  return (
    <div className="mx-auto max-w-4xl animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl">Hearings</h2>
          <p className="mt-1 text-sm text-ink/60">
            Track your court cases: next hearing date, new orders, and an email the day before (and 6 hours before if you
            have not pressed “Got it”).
          </p>
        </div>
        {!adding && (
          <button onClick={() => setAdding(true)} className="bg-ink px-6 py-2 font-medium text-parchment hover:bg-rule">
            + Track a case
          </button>
        )}
      </div>

      {adding && (
        <AddCase
          onDone={(c) => { setAdding(false); if (c) setCases((list) => [c, ...(list ?? [])]) }}
        />
      )}

      {error && <p className="mt-6 text-sm text-gap-red">{error}</p>}
      {cases === null && !error && <p className="mt-10 text-ink/60">Loading…</p>}
      {cases?.length === 0 && !adding && (
        <p className="mt-10 border border-dashed border-rule/30 p-8 text-center text-ink/60">
          No cases yet. Press “Track a case” and enter its CNR number (District or High Court) or diary number (Supreme Court).
        </p>
      )}
      <ul className="mt-8 space-y-4">
        {cases?.map((c) => (
          <CaseCard key={c.id} c={c} onChange={replace} onRemoved={() => setCases((l) => (l ?? []).filter((x) => x.id !== c.id))} />
        ))}
      </ul>
    </div>
  )
}

function AddCase({ onDone }: { onDone: (c: TrackedCase | null) => void }) {
  const [court, setCourt] = useState<Court>('DISTRICT')
  const [cnr, setCnr] = useState('')
  const [diaryNo, setDiaryNo] = useState('')
  const [diaryYear, setDiaryYear] = useState(String(new Date().getFullYear()))
  const [label, setLabel] = useState('')
  const [step, setStep] = useState<'details' | 'captcha'>('details')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const by = COURTS.find((x) => x.id === court)!.by
  const ready = by === 'cnr' ? cnr.replace(/[\s-]/g, '').length === 16 : /^\d+$/.test(diaryNo) && /^\d{4}$/.test(diaryYear)

  const submit = async (lookupId: string, captcha: string) => {
    setBusy(true)
    setError(null)
    try {
      const c = await addCase({
        court, lookupId, captcha, label: label.trim() || undefined,
        ...(by === 'cnr' ? { cnr } : { diaryNo, diaryYear: Number(diaryYear) }),
      })
      onDone(c)
      return true
    } catch (e) {
      setError(errorMessage(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mt-6 border border-rule/30 bg-white/60 p-5">
      <h3 className="text-xl">Track a case</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          Court
          <select value={court} disabled={step === 'captcha'} onChange={(e) => setCourt(e.target.value as Court)}
            className="mt-1 block w-full border border-rule/40 bg-white px-3 py-2">
            {COURTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
        {by === 'cnr' ? (
          <label className="text-sm">
            CNR number <span className="text-ink/50">(16 characters, on every order and the case file)</span>
            <input value={cnr} disabled={step === 'captcha'} onChange={(e) => setCnr(e.target.value.toUpperCase())}
              placeholder="DLCT010012342023" maxLength={20}
              className="mt-1 block w-full border border-rule/40 bg-white px-3 py-2 font-mono tracking-wider" />
          </label>
        ) : (
          <div className="grid grid-cols-2 gap-2 text-sm">
            <label>
              Diary number
              <input value={diaryNo} disabled={step === 'captcha'} onChange={(e) => setDiaryNo(e.target.value.replace(/\D/g, ''))}
                placeholder="12345" className="mt-1 block w-full border border-rule/40 bg-white px-3 py-2" />
            </label>
            <label>
              Year
              <input value={diaryYear} disabled={step === 'captcha'} onChange={(e) => setDiaryYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="mt-1 block w-full border border-rule/40 bg-white px-3 py-2" />
            </label>
          </div>
        )}
        <label className="text-sm sm:col-span-2">
          Your name for it <span className="text-ink/50">(optional)</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} placeholder="e.g. Bail matter, Sharma property suit"
            className="mt-1 block w-full border border-rule/40 bg-white px-3 py-2" />
        </label>
      </div>
      {step === 'details' ? (
        <div className="mt-4 flex gap-2">
          <button onClick={() => setStep('captcha')} disabled={!ready}
            className="bg-ink px-5 py-2 font-medium text-parchment hover:bg-rule disabled:opacity-40">Next</button>
          <button onClick={() => onDone(null)} className="px-3 py-2 text-sm text-ink/60 hover:text-ink">Cancel</button>
        </div>
      ) : (
        <CaptchaStep court={court} busy={busy} onSubmit={submit} onCancel={() => { setStep('details'); setError(null) }} submitLabel="Find case" />
      )}
      {error && <p className="mt-3 text-sm text-gap-red">{error}</p>}
    </section>
  )
}

function CaseCard({ c, onChange, onRemoved }: { c: TrackedCase; onChange: (c: TrackedCase) => void; onRemoved: () => void }) {
  const [mode, setMode] = useState<'view' | 'refresh' | 'edit'>('view')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const s = c.status
  const title = c.label || s?.title || number(c)
  const r = c.reminder
  const reminderSent = r && (r.firstSentAt || r.secondSentAt)

  const run = async (fn: () => Promise<TrackedCase | void>) => {
    setBusy(true)
    setError(null)
    try {
      const out = await fn()
      if (out) onChange(out)
      return true
    } catch (e) {
      setError(errorMessage(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  const refresh = async (lookupId: string, captcha: string) => {
    const ok = await run(() => refreshCase(c.id, lookupId, captcha))
    if (ok) setMode('view')
    return ok
  }

  return (
    <li className="border border-rule/30 bg-white/70 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="truncate text-xl">{title}</h3>
          <p className="text-sm text-ink/60">{courtLabel(c.ref.court)} · {number(c)}{s?.caseNumber ? ` · ${s.caseNumber}` : ''}</p>
          {(s?.status || s?.courtName) && (
            <p className="mt-1 text-sm">{[s?.status, s?.courtName].filter(Boolean).join(' · ')}</p>
          )}
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-widest text-ink/50">Next hearing</div>
          {c.nextHearing ? (
            <>
              <div className="text-lg font-semibold">{fmtDate(c.nextHearing)}</div>
              <div className={`text-sm ${countdown(c.nextHearing).tone}`}>{countdown(c.nextHearing).text}</div>
              {c.manualNextHearing && <div className="text-xs text-ink/50">date you entered</div>}
            </>
          ) : (
            <div className="text-sm text-ink/60">{s?.status?.toLowerCase().includes('dispos') ? 'Case disposed' : 'Not listed yet'}</div>
          )}
        </div>
      </div>

      {!c.changesSeen && c.changes.length > 0 && (
        <div className="mt-4 border-l-4 border-gilt bg-gilt/10 p-3">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-sm">New since last check</strong>
            <button onClick={() => run(() => markSeen(c.id))} disabled={busy} className="text-xs text-rule underline">Mark as seen</button>
          </div>
          <ul className="mt-1 list-disc pl-5 text-sm">{c.changes.map((ch, i) => <li key={i}>{ch.text}</li>)}</ul>
        </div>
      )}

      {r && new Date(r.hearingAt) > new Date() && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          {r.acknowledgedAt ? (
            <span className="text-safe">✓ Got it. No more reminders for this hearing.</span>
          ) : reminderSent ? (
            <>
              <span className="text-gilt">Reminder sent {fmtMoment(r.secondSentAt || r.firstSentAt)}</span>
              <button onClick={() => run(() => acknowledge(c.id))} disabled={busy}
                className="border border-ink px-3 py-1 text-xs font-medium hover:bg-ink hover:text-parchment">Got it</button>
            </>
          ) : (
            <span className="text-ink/60">Email reminder: the day before, and 6 hours before if you don’t press “Got it”.</span>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <button onClick={() => setMode(mode === 'refresh' ? 'view' : 'refresh')} className="font-medium text-rule hover:underline">↻ Refresh from court</button>
        <button onClick={() => setMode(mode === 'edit' ? 'view' : 'edit')} className="text-rule hover:underline">Edit</button>
        {s && (s.history.length > 0 || s.orders.length > 0 || Object.keys(s.details).length > 0) && (
          <button onClick={() => setOpen(!open)} className="text-rule hover:underline">{open ? 'Hide details' : 'History & orders'}</button>
        )}
        <button onClick={() => { if (confirm(`Stop tracking ${title}?`)) run(async () => { await removeCase(c.id); onRemoved() }) }}
          className="ml-auto text-ink/50 hover:text-gap-red">Remove</button>
      </div>
      {c.refreshedAt && <p className="mt-1 text-xs text-ink/40">Last checked {fmtMoment(c.refreshedAt)}</p>}

      {mode === 'refresh' && (
        <CaptchaStep court={c.ref.court} busy={busy} onSubmit={refresh} onCancel={() => setMode('view')} submitLabel="Refresh" />
      )}
      {mode === 'edit' && <EditForm c={c} busy={busy} onCancel={() => setMode('view')}
        onSave={async (edit) => { if (await run(() => editCase(c.id, edit))) setMode('view') }} />}
      {error && <p className="mt-2 text-sm text-gap-red">{error}</p>}
      {open && s && <Details s={s} />}
    </li>
  )
}

function EditForm({ c, busy, onSave, onCancel }: {
  c: TrackedCase
  busy: boolean
  onSave: (e: { label: string | null; manualNextHearing: string | null; hearingTime: string | null }) => void
  onCancel: () => void
}) {
  const [label, setLabel] = useState(c.label ?? '')
  const [date, setDate] = useState(c.manualNextHearing ?? '')
  const [time, setTime] = useState(c.hearingTime ?? '')
  return (
    <form className="mt-4 grid gap-3 border-l-4 border-rule bg-parchment/60 p-4 sm:grid-cols-3"
      onSubmit={(e) => { e.preventDefault(); onSave({ label: label.trim() || null, manualNextHearing: date || null, hearingTime: time || null }) }}>
      <label className="text-sm">Your name for it
        <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} className="mt-1 block w-full border border-rule/40 bg-white px-3 py-2" />
      </label>
      <label className="text-sm">Next hearing <span className="text-ink/50">(if the court shows none)</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 block w-full border border-rule/40 bg-white px-3 py-2" />
      </label>
      <label className="text-sm">Time <span className="text-ink/50">(default 10:00)</span>
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="mt-1 block w-full border border-rule/40 bg-white px-3 py-2" />
      </label>
      <div className="flex gap-2 sm:col-span-3">
        <button type="submit" disabled={busy} className="bg-ink px-5 py-2 text-parchment hover:bg-rule disabled:opacity-40">Save</button>
        <button type="button" onClick={onCancel} className="px-3 py-2 text-sm text-ink/60 hover:text-ink">Cancel</button>
      </div>
    </form>
  )
}

function Details({ s }: { s: NonNullable<TrackedCase['status']> }) {
  return (
    <div className="mt-4 space-y-5 border-t border-rule/20 pt-4 text-sm">
      {s.orders.length > 0 && (
        <section>
          <h4 className="font-semibold">Orders</h4>
          <ul className="mt-1 space-y-1">
            {s.orders.map((o, i) => (
              <li key={i}>
                <span className="text-ink/60">{fmtDate(o.orderDate)}</span> ·{' '}
                {o.url ? <a href={o.url} target="_blank" rel="noreferrer" className="text-rule underline">{o.title}</a> : o.title}
              </li>
            ))}
          </ul>
        </section>
      )}
      {s.history.length > 0 && (
        <section>
          <h4 className="font-semibold">Hearing history</h4>
          <table className="mt-1 w-full text-left">
            <thead className="text-xs uppercase text-ink/50"><tr><th className="py-1">Heard on</th><th>Next date</th><th>Purpose</th><th>Judge</th></tr></thead>
            <tbody>
              {s.history.map((h, i) => (
                <tr key={i} className="border-t border-rule/10">
                  <td className="py-1">{fmtDate(h.businessDate)}</td><td>{fmtDate(h.hearingDate)}</td><td>{h.purpose ?? ''}</td><td>{h.judge ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {Object.keys(s.details).length > 0 && (
        <section>
          <h4 className="font-semibold">Case details from the court</h4>
          <dl className="mt-1 grid grid-cols-[auto,1fr] gap-x-4 gap-y-1">
            {Object.entries(s.details).slice(0, 40).map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-ink/60">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </section>
      )}
    </div>
  )
}
