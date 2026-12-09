import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { IS_MOCK, MOCK_OTP, changePassword, fetchActivity, fetchMe, sendPasswordOtp, updateLocation } from '../lib/api'
import type { Activity } from '../types/user/types'
import LawyerListingForm from './LawyerListingForm'
import LocationFields, { CityPincodeFields } from './LocationFields'

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

const LABEL: Record<string, string> = {
  REGISTERED: 'Registered',
  LOGGED_IN: 'Signed in',
  LOGIN_FAILED: 'Failed sign-in',
  PROFILE_UPDATED: 'Profile',
  CASE_CREATED: 'Case',
  DOCUMENT_UPLOADED: 'Upload',
  ANALYSIS_STARTED: 'Analysis',
  ANALYSIS_COMPLETED: 'Analysis',
  ANALYSIS_FAILED: 'Analysis',
  RESULT_VIEWED: 'Viewed',
  LAWYERS_SUGGESTED: 'Lawyers',
  LAWYER_CONTACTED: 'Call',
  LAWYER_FEEDBACK: 'Rating',
  LAWYER_PROFILE_UPDATED: 'Listing',
  ROLE_CHANGED: 'Account',
  PASSWORD_CHANGED: 'Password',
  PASSWORD_OTP_VIEWED: 'Password',
  PASSWORD_OTP_REQUESTED: 'Password',
  PASSWORD_OTP_FAILED: 'Password',
  LOGGED_OUT: 'Signed out',
  ADMIN_ACTION: 'Admin',
  CASE_DELETED: 'Deleted',
  DOCUMENT_DELETED: 'Deleted',
  LISTING_DELETED: 'Deleted',
}

function Details({ d }: { d: Record<string, unknown> }) {
  const entries = Object.entries(d)
  if (!entries.length) return null
  return (
    <dl className="mt-1 grid grid-cols-[max-content_1fr] gap-x-3 text-xs text-ink/60">
      {entries.map(([k, v]) => (
        <div key={k} className="contents">
          <dt>{k}</dt>
          <dd className="break-words">{Array.isArray(v) ? v.join(' | ') : typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Mock mode has no server to promote an account, so this switches the mock account to admin and back. */
function MockAdminSwitch({ isAdmin }: { isAdmin: boolean }) {
  const mockAdmin = useStore((s) => s.mockAdmin)
  return (
    <div className="space-y-2 border border-dashed border-gilt bg-gilt/10 p-4 text-sm">
      <p className="font-semibold">Mock mode</p>
      <p className="text-ink/70">
        {isAdmin
          ? 'You are acting as an admin. The Admin button in the header opens the admin screens over sample data.'
          : 'Try the admin screens: switch this mock account to an admin. This exists only in mock mode.'}
      </p>
      <button onClick={() => mockAdmin(!isAdmin)} className="border border-rule px-4 py-2 text-sm text-rule hover:bg-rule hover:text-parchment">
        {isAdmin ? 'Stop acting as admin' : 'Act as admin'}
      </button>
    </div>
  )
}

/** A member of the public who is a practising advocate can switch to a lawyer account. */
function BecomeLawyer() {
  const becomeLawyer = useStore((s) => s.becomeLawyer)
  const [open, setOpen] = useState(false)
  const [bar, setBar] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const confirm = async () => {
    setBusy(true)
    setErr(null)
    try {
      await becomeLawyer(bar)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 border border-rule/30 bg-white/60 p-4">
      <h3 className="text-lg">Are you a lawyer?</h3>
      <p className="text-sm text-ink/70">
        Switch to a lawyer account to analyse cases as a professional and to create a directory listing, so people can find you.
        Lawyers are not shown lawyer suggestions. Your listing appears only after an admin verifies it.
      </p>
      {!open
        ? <button onClick={() => setOpen(true)} className="border border-rule px-4 py-2 text-sm text-rule hover:bg-rule hover:text-parchment">Switch to lawyer account</button>
        : (
          <div className="space-y-2">
            <label className="block text-sm">Bar Council enrollment number <span className="text-ink/50">(optional now, needed for your listing)</span>
              <input className="mt-1 w-full border border-rule/40 bg-white px-3 py-2" value={bar} maxLength={60}
                onChange={(e) => setBar(e.target.value)} placeholder="D/1234/2015" />
            </label>
            <p className="text-xs text-ink/60">I confirm that I am an advocate enrolled with a State Bar Council. You can switch back to a public account later.</p>
            <div className="flex gap-2">
              <button disabled={busy} onClick={confirm} className="bg-ink px-5 py-2 text-sm text-parchment disabled:opacity-40">Confirm and switch</button>
              <button disabled={busy} onClick={() => setOpen(false)} className="border border-rule/40 px-4 py-2 text-sm">Cancel</button>
            </div>
            {err && <p className="text-sm text-gap-red">{err}</p>}
          </div>
        )}
    </div>
  )
}

/** A lawyer who wants to use the app as a member of the public again. */
function BecomePublic() {
  const becomePublic = useStore((s) => s.becomePublic)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const confirm = async () => {
    setBusy(true)
    setErr(null)
    try {
      await becomePublic()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2 border border-rule/30 bg-white/60 p-4">
      {!open
        ? <button onClick={() => setOpen(true)} className="text-sm text-rule underline">Switch back to a public account</button>
        : (
          <>
            <p className="text-sm text-ink/70">
              Your directory listing will be taken out of the directory and you will get lawyer suggestions on your results.
              To become a lawyer again, an admin must verify your listing again.
            </p>
            <div className="flex gap-2">
              <button disabled={busy} onClick={confirm} className="bg-ink px-5 py-2 text-sm text-parchment disabled:opacity-40">Switch to public</button>
              <button disabled={busy} onClick={() => setOpen(false)} className="border border-rule/40 px-4 py-2 text-sm">Cancel</button>
            </div>
            {err && <p className="text-sm text-gap-red">{err}</p>}
          </>
        )}
    </div>
  )
}

/** Two steps: a code is emailed to the account address, then code + new password. */
function ChangePassword({ email, onDone }: { email: string; onDone: () => void }) {
  const [step, setStep] = useState<'closed' | 'code'>('closed')
  const [otp, setOtp] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const send = async () => {
    setBusy(true); setErr(null); setMsg(null)
    try {
      await sendPasswordOtp()
      setStep('code')
      setMsg(IS_MOCK ? `Mock mode: no email is sent, the code is ${MOCK_OTP}.` : `We sent a 6-digit code to ${email}. It is valid for 10 minutes.`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    setBusy(true); setErr(null)
    try {
      await changePassword(otp, pw)
      setStep('closed'); setOtp(''); setPw('')
      setMsg('Password changed. You will be signed out; sign in again with the new password.')
      setTimeout(onDone, 2500)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 border border-rule/30 bg-white/60 p-4">
      <h3 className="text-lg">Password</h3>
      {step === 'closed' && (
        <button disabled={busy} onClick={send} className="border border-rule px-4 py-2 text-sm text-rule hover:bg-rule hover:text-parchment disabled:opacity-40">
          Change password (code by email)
        </button>
      )}
      {step === 'code' && (
        <div className="space-y-2">
          <input className="w-full border border-rule/40 bg-white px-3 py-2 tracking-widest" inputMode="numeric" maxLength={6}
            placeholder="6-digit code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          <input className="w-full border border-rule/40 bg-white px-3 py-2" type="password" minLength={8} maxLength={128}
            placeholder="New password (8+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} />
          <div className="flex gap-2">
            <button disabled={busy || otp.length !== 6 || pw.length < 8} onClick={save} className="bg-ink px-5 py-2 text-sm text-parchment disabled:opacity-40">Change password</button>
            <button disabled={busy} onClick={send} className="border border-rule/40 px-4 py-2 text-sm">Resend code</button>
            <button disabled={busy} onClick={() => { setStep('closed'); setErr(null); setMsg(null) }} className="border border-rule/40 px-4 py-2 text-sm">Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className="text-sm text-safe">{msg}</p>}
      {err && <p className="text-sm text-gap-red">{err}</p>}
    </div>
  )
}

export default function Account() {
  const user = useStore((s) => s.user)
  const setUser = useStore((s) => s.setUser)
  const logout = useStore((s) => s.logout)
  const setView = useStore((s) => s.setView)
  const [activity, setActivity] = useState<Activity[] | null>(null)
  const [country, setCountry] = useState(user?.country ?? 'India')
  const [state, setState] = useState(user?.state ?? '')
  const [city, setCity] = useState(user?.city ?? '')
  const [pincode, setPincode] = useState(user?.pincode ?? '')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchMe().then((u) => {
      setUser(u); setCountry(u.country); setState(u.state ?? ''); setCity(u.city ?? ''); setPincode(u.pincode ?? '')
    }).catch(() => {})
    fetchActivity(200).then(setActivity).catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, [setUser])

  if (!user) return null
  const changed = country !== user.country || state !== (user.state ?? '')
    || city !== (user.city ?? '') || pincode !== (user.pincode ?? '')
  const pinOk = pincode === '' || /^[1-9][0-9]{5}$/.test(pincode)

  const save = async () => {
    setMsg(null)
    setError(null)
    try {
      const u = await updateLocation({ country, state, city, pincode })
      setUser(u)
      setMsg('Saved. New cases and lawyer suggestions will use this location.')
      setActivity(await fetchActivity(200))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <section>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-gilt">Account</p>
          <h2 className="text-3xl font-semibold">{user.name}</h2>
          <p className="text-sm text-ink/60">{user.email}</p>
        </div>
        <button onClick={() => setView('analyze')} className="border border-rule px-4 py-2 text-sm text-rule hover:bg-rule hover:text-parchment">
          Back to analysis
        </button>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 border border-rule/30 bg-white/60 p-4 text-sm">
            <dt className="text-ink/60">Member since</dt><dd>{fmt(user.createdAt)}</dd>
            <dt className="text-ink/60">Last sign-in</dt><dd>{fmt(user.lastLoginAt)}</dd>
            <dt className="text-ink/60">Country</dt><dd>{user.country}</dd>
            <dt className="text-ink/60">State</dt><dd>{user.state ?? '—'}</dd>
            <dt className="text-ink/60">City</dt><dd>{[user.city, user.pincode].filter(Boolean).join(' ') || '—'}</dd>
            <dt className="text-ink/60">Account</dt><dd>{user.role === 'PUBLIC' ? 'Member of the public' : user.role === 'LAWYER' ? 'Lawyer' : user.role}</dd>
            <dt className="text-ink/60">High Court</dt><dd>{user.highCourt ?? '—'}</dd>
            <dt className="text-ink/60">Plan</dt><dd>{user.plan}</dd>
          </dl>
          <div className="space-y-3 border border-rule/30 bg-white/60 p-4">
            <h3 className="text-lg">Your location</h3>
            <LocationFields country={country} state={state} onChange={(c, s) => { setCountry(c); setState(s) }} />
            <CityPincodeFields city={city} pincode={pincode} onChange={(c, p) => { setCity(c); setPincode(p) }} />
            <button disabled={!changed || !state || !pinOk} onClick={save} className="bg-ink px-5 py-2 text-sm text-parchment disabled:opacity-40">Save</button>
            {msg && <p className="text-sm text-safe">{msg}</p>}
          </div>
          <ChangePassword email={user.email} onDone={logout} />
          {IS_MOCK && <MockAdminSwitch isAdmin={user.role === 'ADMIN'} />}
          {user.role === 'PUBLIC' && <BecomeLawyer />}
          {user.role === 'LAWYER' && <LawyerListingForm user={user} />}
          {user.role === 'LAWYER' && <BecomePublic />}
        </div>

        <div>
          <h3 className="border-b border-rule pb-2 text-xl">Activity</h3>
          {error && <p className="mt-2 text-sm text-gap-red">{error}</p>}
          {!activity && !error && <p className="mt-3 text-sm text-ink/50">Loading…</p>}
          {activity?.length === 0 && <p className="mt-3 text-sm text-ink/50">No activity yet.</p>}
          <ol className="mt-3 space-y-2">
            {activity?.map((a) => (
              <li key={a.id} className={`border-l-4 bg-white/60 p-3 ${a.type.endsWith('FAILED') ? 'border-gap-red' : 'border-gilt'}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span>
                    <span className="mr-2 text-[11px] font-semibold uppercase tracking-widest text-rule">{LABEL[a.type] ?? a.type}</span>
                    {a.summary}
                  </span>
                  <time className="shrink-0 text-xs text-ink/50">{fmt(a.at)}</time>
                </div>
                {a.details && <Details d={a.details} />}
                {a.ip && <p className="mt-1 text-[11px] text-ink/40">from {a.ip}</p>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
