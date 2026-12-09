import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useStore } from '../store'
import {
  adminActivity, adminAddMonths, adminCreateLawyer, adminLawyers, adminUpdateLawyer, adminUserOtp, adminUserTrack, adminUsers, adminVerifyLawyer,
} from '../lib/api'
import type { ActivityAction, AdminActivityRow, AdminLawyer, AdminOtp, AdminUserRow, AdminUserTrack, LawyerFilter } from '../types/admin/types'
import type { Activity } from '../types/user/types'
import type { CaseType } from '../types/documents/types'
import type { LawyerProfileInput } from '../types/lawyers/types'
import ListingFields from './ListingFields'

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—')
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))

const btn = 'border border-rule px-3 py-1 text-xs text-rule hover:bg-rule hover:text-parchment disabled:opacity-40'

// ------------------------------------------------------------------ one history entry

const ACTION_STYLE: Record<ActivityAction, { label: string; badge: string; border: string }> = {
  ADD: { label: 'Added', badge: 'bg-safe text-white', border: 'border-safe' },
  UPDATE: { label: 'Updated', badge: 'bg-gilt text-ink', border: 'border-gilt' },
  DELETE: { label: 'Deleted', badge: 'bg-gap-red text-white', border: 'border-gap-red' },
  OTHER: { label: 'Activity', badge: 'bg-ink/10 text-ink/70', border: 'border-rule/30' },
}

/** What was changed: for edits "field: old → new", for the rest the recorded details. Secrets never appear here. */
function DetailLines({ d }: { d: Record<string, unknown> }) {
  const rows: [string, string][] = []
  for (const [k, v] of Object.entries(d)) {
    if (k === 'changed' && v && typeof v === 'object') {
      for (const [f, change] of Object.entries(v as Record<string, unknown>)) rows.push([f, String(change)])
    } else if (/^(from|to)[A-Z]/.test(k)) {
      continue
    } else {
      rows.push([k, Array.isArray(v) ? v.join(' | ') : typeof v === 'object' ? JSON.stringify(v) : String(v)])
    }
  }
  // Profile edits record from*/to* pairs: show them as "field: from → to".
  for (const k of Object.keys(d)) {
    if (/^from[A-Z]/.test(k)) {
      const f = k.slice(4)
      rows.push([f.charAt(0).toLowerCase() + f.slice(1), `${d[k] ?? '—'} → ${d['to' + f] ?? '—'}`])
    }
  }
  if (!rows.length) return null
  return (
    <dl className="mt-1 grid grid-cols-[max-content_1fr] gap-x-3 text-xs text-ink/65">
      {rows.map(([k, v]) => <div key={k} className="contents"><dt>{k}</dt><dd className="break-words">{v}</dd></div>)}
    </dl>
  )
}

function HistoryItem({ a, action, who }: { a: Activity; action: ActivityAction; who?: string }) {
  const s = ACTION_STYLE[action]
  return (
    <li className={`border-l-4 bg-white/60 p-2 text-sm ${a.type.endsWith('FAILED') ? 'border-gap-red' : s.border}`}>
      <div className="flex justify-between gap-3">
        <span>
          <span className={`mr-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest ${s.badge}`}>{s.label}</span>
          <span className="mr-2 text-[11px] font-semibold uppercase tracking-widest text-rule">{a.type}</span>
          {a.summary}
          {who && <span className="ml-2 text-xs text-ink/60">· {who}</span>}
        </span>
        <time className="shrink-0 text-xs text-ink/50">{fmt(a.at)}</time>
      </div>
      {a.details && action !== 'OTHER' && <DetailLines d={a.details} />}
      {a.ip && <p className="text-[11px] text-ink/40">from {a.ip}</p>}
    </li>
  )
}

// ------------------------------------------------------------------ users

/** The user's pending password code with a live countdown. Viewing a live code is logged in the user's activity. */
function PasswordOtpPanel({ userId }: { userId: string }) {
  const [otp, setOtp] = useState<AdminOtp | null>(null)
  const [left, setLeft] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const load = async () => {
    setBusy(true); setErr(null)
    try {
      const o = await adminUserOtp(userId)
      setOtp(o)
      setLeft(o.expiresAt ? Math.max(0, Math.floor((new Date(o.expiresAt).getTime() - Date.now()) / 1000)) : 0)
    } catch (e) {
      setErr(msg(e))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!otp?.active) return
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [otp])

  const live = !!otp?.active && left > 0
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')

  return (
    <div className="mt-4 space-y-2 border border-rule/30 bg-white/60 p-4">
      <h4 className="text-lg">Password code</h4>
      <p className="text-xs text-ink/60">
        For a user whose email did not arrive. Share it only after confirming who they are. Viewing a live code is written to their activity log.
      </p>
      {!otp && <button disabled={busy} onClick={load} className={btn}>Show current code</button>}
      {otp && (
        <div className="space-y-1 text-sm">
          {live ? (
            <>
              <p className="font-mono text-3xl tracking-[0.4em]">{otp.code}</p>
              <p>Expires at <b>{fmt(otp.expiresAt)}</b> · <b className={left < 60 ? 'text-gap-red' : ''}>{mm}:{ss}</b> left</p>
            </>
          ) : otp.active === false && otp.attemptsUsed >= otp.maxAttempts && left > 0 ? (
            <p className="text-gap-red">Locked after {otp.maxAttempts} wrong tries. The user must ask for a new code.</p>
          ) : (
            <p className="text-ink/60">{otp.sentAt ? `No live code. The last one was sent ${fmt(otp.sentAt)} and expired ${fmt(otp.expiresAt)}.` : 'No code has been requested.'}</p>
          )}
          {otp.sentAt && <p className="text-xs text-ink/50">Sent {fmt(otp.sentAt)} · wrong tries {otp.attemptsUsed}/{otp.maxAttempts}</p>}
          <button disabled={busy} onClick={load} className={btn}>Refresh</button>
        </div>
      )}
      {err && <p className="text-sm text-gap-red">{err}</p>}
    </div>
  )
}

function Users() {
  const [rows, setRows] = useState<AdminUserRow[] | null>(null)
  const [track, setTrack] = useState<AdminUserTrack | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { adminUsers().then(setRows).catch((e) => setError(msg(e))) }, [])
  const open = (id: string) => adminUserTrack(id).then(setTrack).catch((e) => setError(msg(e)))

  if (track) {
    return (
      <div>
        <button onClick={() => setTrack(null)} className={btn}>← All users</button>
        <h3 className="mt-4 text-2xl">{track.user.name} <span className="text-sm text-ink/60">{track.user.email}</span></h3>
        <p className="text-sm text-ink/60">
          {track.user.role} · {track.user.plan} · {[track.user.city, track.user.pincode, track.user.state, track.user.country].filter(Boolean).join(', ')}
          {' '}· joined {fmt(track.user.createdAt)} · last sign-in {fmt(track.user.lastLoginAt)}
        </p>
        <PasswordOtpPanel key={track.user.id} userId={track.user.id} />
        <h4 className="mt-6 border-b border-rule pb-1 text-lg">Cases <span className="text-sm text-ink/50">{track.cases.length}</span></h4>
        {track.cases.length === 0 && <p className="mt-2 text-sm text-ink/50">No cases.</p>}
        <ul className="mt-2 space-y-1 text-sm">
          {track.cases.map((c) => (
            <li key={c.id}>{c.title} · {c.caseType} · {c.status} · {c.gapCount} gaps · {c.judgmentCount} judgments · {fmt(c.createdAt)}</li>
          ))}
        </ul>
        <h4 className="mt-6 border-b border-rule pb-1 text-lg">Activity <span className="text-sm text-ink/50">{track.activity.length}</span></h4>
        <ol className="mt-2 space-y-2">
          {track.activity.map((t) => <HistoryItem key={t.activity.id} a={t.activity} action={t.action} />)}
        </ol>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      {error && <p className="mb-2 text-sm text-gap-red">{error}</p>}
      {!rows && !error && <p className="text-sm text-ink/50">Loading…</p>}
      {rows && (
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-widest text-ink/50">
            <tr><th className="py-2 pr-4">Name</th><th className="pr-4">Email</th><th className="pr-4">Role</th><th className="pr-4">State</th><th className="pr-4">Joined</th><th className="pr-4">Last sign-in</th><th>Cases used</th></tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} onClick={() => open(u.id)} className="cursor-pointer border-t border-rule/20 hover:bg-white/60">
                <td className="py-2 pr-4">{u.name}</td><td className="pr-4">{u.email}</td><td className="pr-4">{u.role}</td>
                <td className="pr-4">{u.state ?? '—'}</td><td className="pr-4">{day(u.createdAt)}</td><td className="pr-4">{fmt(u.lastLoginAt)}</td>
                <td>{u.usedQuota}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- activity feed

const ACTIVITY_TYPES = ['REGISTERED', 'LOGGED_IN', 'LOGIN_FAILED', 'LOGGED_OUT', 'PROFILE_UPDATED', 'CASE_CREATED',
  'DOCUMENT_UPLOADED', 'ANALYSIS_STARTED', 'ANALYSIS_COMPLETED', 'ANALYSIS_FAILED', 'RESULT_VIEWED', 'LAWYERS_SUGGESTED',
  'LAWYER_CONTACTED', 'LAWYER_FEEDBACK', 'LAWYER_PROFILE_UPDATED', 'ROLE_CHANGED', 'PASSWORD_OTP_REQUESTED',
  'PASSWORD_OTP_FAILED', 'PASSWORD_CHANGED', 'PASSWORD_OTP_VIEWED', 'ADMIN_ACTION', 'CASE_DELETED', 'DOCUMENT_DELETED', 'LISTING_DELETED']

/** What every user did, newest first; filter by type or email, 100 at a time. */
function ActivityFeed() {
  const [type, setType] = useState('')
  const [action, setAction] = useState<ActivityAction | ''>('')
  const [who, setWho] = useState('')
  const [rows, setRows] = useState<AdminActivityRow[] | null>(null)
  const [more, setMore] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (append: boolean, from: AdminActivityRow[] | null) => {
    setError(null)
    try {
      const got = await adminActivity({ type: type || undefined, action: action || undefined, before: append ? from?.[from.length - 1]?.activity.at : undefined })
      setMore(got.length === 100)
      setRows(append ? [...(from ?? []), ...got] : got)
    } catch (e) {
      setError(msg(e))
    }
  }, [type, action])

  useEffect(() => { setRows(null); void load(false, null) }, [load])

  const shown = rows?.filter((r) => !who.trim() || `${r.userName} ${r.userEmail}`.toLowerCase().includes(who.trim().toLowerCase()))
  return (
    <div>
      <div className="mb-3 flex gap-2">
        {([['', 'Everything'], ['ADD', 'Added'], ['UPDATE', 'Updated'], ['DELETE', 'Deleted'], ['OTHER', 'Other']] as const).map(([v, label]) => (
          <button key={v} onClick={() => setAction(v)}
            className={`border px-3 py-1 text-xs ${action === v ? 'border-ink bg-ink text-parchment' : 'border-rule/40 hover:border-ink'}`}>{label}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <select value={type} onChange={(e) => setType(e.target.value)} className="border border-rule/40 bg-white px-2 py-1 text-sm">
          <option value="">All events</option>
          {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Filter loaded rows by name or email"
          className="min-w-64 border border-rule/40 bg-white px-2 py-1 text-sm" />
        <button onClick={() => load(false, null)} className={btn}>Refresh</button>
      </div>
      {error && <p className="mt-2 text-sm text-gap-red">{error}</p>}
      {!rows && !error && <p className="mt-3 text-sm text-ink/50">Loading…</p>}
      {shown?.length === 0 && <p className="mt-3 text-sm text-ink/50">Nothing here.</p>}
      <ol className="mt-3 space-y-2">
        {shown?.map((r) => (
          <HistoryItem key={r.activity.id} a={r.activity} action={r.action}
            who={`${r.userName ?? 'Unknown user'}${r.userEmail ? ` (${r.userEmail})` : ''}`} />
        ))}
      </ol>
      {more && rows && rows.length > 0 && <button onClick={() => load(true, rows)} className={`${btn} mt-3`}>Load older</button>}
    </div>
  )
}

// ---------------------------------------------------------------- lawyers

const STATUS_TONE: Record<AdminLawyer['status'], string> = {
  PENDING_VERIFICATION: 'border-gap-red text-gap-red',
  NOT_PAID: 'border-gilt text-gilt',
  LISTED: 'border-safe text-safe',
}

const blank: LawyerProfileInput = {
  name: '', phone: '', address: '', city: '', state: '', pincode: '', practiceAreas: ['CRIMINAL'],
  enrollmentNo: '', barCouncil: '', experienceYears: 0, highCourtCases: 0, supremeCourtCases: 0,
}

const toInput = (l: AdminLawyer): LawyerProfileInput => ({
  name: l.name, phone: l.phone, address: l.address, city: l.city, state: l.state, pincode: l.pincode,
  practiceAreas: l.practiceAreas as CaseType[], enrollmentNo: l.enrollmentNo, barCouncil: l.barCouncil ?? '',
  experienceYears: l.experienceYears, highCourtCases: l.highCourtCases, supremeCourtCases: l.supremeCourtCases,
})

/**
 * Add a lawyer (isNew) or edit one. An admin's edit keeps the lawyer's verification, so check the
 * enrollment number yourself; a new lawyer can be verified straight away.
 */
function LawyerEditor({ initial, isNew, onSaved, onCancel }: {
  initial: LawyerProfileInput
  isNew: boolean
  onSaved: (input: LawyerProfileInput, verified: boolean) => Promise<void>
  onCancel: () => void
}) {
  const [form, setForm] = useState(initial)
  const [verified, setVerified] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try { await onSaved(form, verified) } catch (x) { setErr(msg(x)); setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-3 border border-rule/30 bg-white p-4">
      <h4 className="text-lg">{isNew ? 'Add a lawyer' : 'Edit lawyer'}</h4>
      <ListingFields form={form} setForm={setForm} />
      {isNew && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />
          I have checked the enrollment number: list as verified
        </label>
      )}
      <div className="flex gap-2">
        <button disabled={busy || form.practiceAreas.length === 0} className="bg-ink px-5 py-2 text-sm text-parchment disabled:opacity-40">
          {busy ? 'Saving…' : isNew ? 'Add lawyer' : 'Save changes'}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="border border-rule/40 px-4 py-2 text-sm">Cancel</button>
      </div>
      {err && <p className="text-sm text-gap-red">{err}</p>}
    </form>
  )
}

function LawyerCard({ l, onChange }: { l: AdminLawyer; onChange: (l: AdminLawyer) => void }) {
  const [months, setMonths] = useState(1)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)

  if (editing) {
    return (
      <LawyerEditor initial={toInput(l)} isNew={false} onCancel={() => setEditing(false)}
        onSaved={async (input) => { onChange(await adminUpdateLawyer(l.id, input)); setEditing(false) }} />
    )
  }

  const run = async (fn: () => Promise<AdminLawyer>) => {
    setBusy(true); setErr(null)
    try { onChange(await fn()) } catch (e) { setErr(msg(e)) } finally { setBusy(false) }
  }

  return (
    <article className={`border-l-4 bg-white/60 p-4 ${STATUS_TONE[l.status].split(' ')[0]}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-serif text-lg font-semibold">{l.name}</span>
        <span className={`border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-widest ${STATUS_TONE[l.status]}`}>
          {l.status === 'PENDING_VERIFICATION' ? 'Needs verification' : l.status === 'NOT_PAID' ? 'Verified · not paid' : `Listed until ${day(l.listedUntil)}`}
        </span>
      </div>
      <p className="text-sm text-ink/70">{l.phone} · {l.address}, {l.city} {l.pincode}, {l.state}</p>
      <p className="mt-1 text-sm">
        <span className="font-semibold">Enrollment:</span> {l.enrollmentNo || '—'}{l.barCouncil && ` (${l.barCouncil})`} ·{' '}
        {l.experienceYears} yrs · HC cases {l.highCourtCases} · SC cases {l.supremeCourtCases} · {l.practiceAreas.join(', ') || '—'}
      </p>
      <p className="text-xs text-ink/50">
        {l.addedBy === 'SELF' ? 'Signed up themselves' : 'Added by admin'} · rating {l.rating ?? '—'} ({l.ratingCount})
        {l.subscriptions.length > 0 && ` · ${l.subscriptions.length} payment(s) recorded`}
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-rule/20 pt-3">
        <button disabled={busy} className={btn} onClick={() => setEditing(true)}>Edit details</button>
        <button disabled={busy} className={btn} onClick={() => run(() => adminVerifyLawyer(l.id, !l.verified))}>
          {l.verified ? 'Remove verification' : 'Mark verified (I checked the enrollment number)'}
        </button>
        {l.verified && (
          <>
            <label className="text-xs">Paid months
              <input type="number" min={1} max={24} value={months} onChange={(e) => setMonths(Number(e.target.value))}
                className="ml-1 w-14 border border-rule/40 bg-white px-1 py-0.5" />
            </label>
            <label className="text-xs">Note
              <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="UPI ref, amount"
                className="ml-1 w-44 border border-rule/40 bg-white px-1 py-0.5" />
            </label>
            <button disabled={busy || months < 1 || months > 24} className={btn} onClick={() => run(() => adminAddMonths(l.id, months, note))}>
              Record payment
            </button>
          </>
        )}
      </div>
      {err && <p className="mt-2 text-sm text-gap-red">{err}</p>}
    </article>
  )
}

function Lawyers() {
  const [filter, setFilter] = useState<LawyerFilter>('PENDING')
  const [rows, setRows] = useState<AdminLawyer[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setRows(null); setError(null)
    adminLawyers(filter).then(setRows).catch((e) => setError(msg(e)))
  }, [filter])
  useEffect(load, [load])

  const replace = (l: AdminLawyer) => setRows((r) => r?.map((x) => (x.id === l.id ? l : x)) ?? r)
  const [adding, setAdding] = useState(false)

  return (
    <div>
      {adding ? (
        <div className="mb-4">
          <LawyerEditor initial={blank} isNew onCancel={() => setAdding(false)}
            onSaved={async (input, verified) => {
              await adminCreateLawyer(input, verified)
              setAdding(false)
              // The new lawyer shows under "Needs verification" or "Not paid", so show all to find them.
              if (filter === 'ALL') load(); else setFilter('ALL')
            }} />
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className={`${btn} mb-4`}>+ Add a lawyer</button>
      )}
      <div className="flex gap-2">
        {(['PENDING', 'LISTED', 'UNPAID', 'ALL'] as LawyerFilter[]).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`border px-3 py-1 text-xs ${filter === f ? 'border-ink bg-ink text-parchment' : 'border-rule/40 hover:border-ink'}`}>
            {f === 'PENDING' ? 'Needs verification' : f === 'UNPAID' ? 'Not paid' : f === 'LISTED' ? 'Listed' : 'All'}
          </button>
        ))}
      </div>
      {error && <p className="mt-3 text-sm text-gap-red">{error}</p>}
      {!rows && !error && <p className="mt-3 text-sm text-ink/50">Loading…</p>}
      {rows?.length === 0 && <p className="mt-3 text-sm text-ink/50">No lawyers here.</p>}
      <div className="mt-3 space-y-3">{rows?.map((l) => <LawyerCard key={l.id} l={l} onChange={replace} />)}</div>
      <p className="mt-4 text-xs text-ink/50">
        A lawyer is shown to people only while verified AND inside a paid period. Payment never changes their position: order comes from PIN code, city and rating.
      </p>
    </div>
  )
}

// ------------------------------------------------------------------ page

export default function Admin() {
  const setView = useStore((s) => s.setView)
  const [tab, setTab] = useState<'users' | 'lawyers' | 'activity'>('lawyers')
  return (
    <section>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-gilt">Admin</p>
          <h2 className="text-3xl font-semibold">{tab === 'users' ? 'Users' : tab === 'activity' ? 'Activity' : 'Lawyer directory'}</h2>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setView('account')} className="border border-rule px-4 py-2 text-sm text-rule hover:bg-rule hover:text-parchment">Password &amp; account</button>
          <button onClick={() => setView('analyze')} className="border border-rule px-4 py-2 text-sm text-rule hover:bg-rule hover:text-parchment">Back to analysis</button>
        </div>
      </div>
      <div className="mt-4 flex gap-4 border-b border-rule/30">
        {(['lawyers', 'users', 'activity'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-1 pb-2 text-sm ${tab === t ? 'border-ink font-semibold' : 'border-transparent text-ink/60'}`}>
            {t === 'users' ? 'Users' : t === 'activity' ? 'Activity' : 'Lawyers'}
          </button>
        ))}
      </div>
      <div className="mt-5">{tab === 'users' ? <Users /> : tab === 'activity' ? <ActivityFeed /> : <Lawyers />}</div>
    </section>
  )
}
