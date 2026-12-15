import { useState, type FormEvent } from 'react'
import { useStore } from '../store'
import { IS_MOCK, MOCK_OTP, resetPassword, sendPasswordOtp } from '../lib/api'
import { INDIA } from '../lib/courts'
import type { AccountType } from '../types/user/types'
import LocationFields, { CityPincodeFields, inputClass } from './LocationFields'
import { ErrorCode, appError } from '../lib/errors'

const ACCOUNT_TYPES: { value: AccountType; label: string; hint: string }[] = [
  { value: 'PUBLIC', label: 'I need legal help', hint: 'Check my case and find a lawyer near me' },
  { value: 'LAWYER', label: 'I am a lawyer', hint: 'Analyse cases and list myself for clients' },
]

export default function AuthPanel() {
  const login = useStore((s) => s.login)
  const register = useStore((s) => s.register)
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [otpSent, setOtpSent] = useState(false)
  const [otp, setOtp] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [accountType, setAccountType] = useState<AccountType>('PUBLIC')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [country, setCountry] = useState(INDIA)
  const [state, setState] = useState('')
  const [city, setCity] = useState('')
  const [pincode, setPincode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'forgot') {
        if (!otpSent) {
          await sendPasswordOtp(email)
          setOtpSent(true)
          setNotice(IS_MOCK ? `Mock mode: no email is sent, the code is ${MOCK_OTP}.` : 'If this email is registered, a 6-digit code is on its way. It is valid for 10 minutes.')
        } else {
          await resetPassword(email, otp, password)
          setMode('login'); setOtpSent(false); setOtp(''); setPassword('')
          setNotice('Password changed. Sign in with the new password.')
        }
      } else if (mode === 'login') await login(email, password)
      else await register({ name, email, password, accountType, country, state, city, pincode })
    } catch (err) {
      setError(err instanceof Error ? err.message : appError(ErrorCode.SOMETHING_WENT_WRONG).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-md py-10">
      <h2 className="text-3xl font-semibold">{mode === 'login' ? 'Sign in' : mode === 'forgot' ? 'Reset password' : 'Create your account'}</h2>
      {IS_MOCK && <p className="mt-1 text-xs text-ink/50">Mock mode: your account is kept in this browser only.</p>}
      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === 'register' && (
          <div className="grid grid-cols-2 gap-3">
            {ACCOUNT_TYPES.map((t) => (
              <label key={t.value}
                className={`cursor-pointer border p-3 text-sm ${accountType === t.value ? 'border-ink bg-ink text-parchment' : 'border-rule/40 bg-white/60 hover:border-ink'}`}>
                <input type="radio" name="accountType" value={t.value} checked={accountType === t.value}
                  onChange={() => setAccountType(t.value)} className="sr-only" />
                <span className="font-medium">{t.label}</span>
                <span className={`mt-1 block text-xs ${accountType === t.value ? 'text-parchment/70' : 'text-ink/60'}`}>{t.hint}</span>
              </label>
            ))}
          </div>
        )}
        {mode === 'register' && (
          <label className="block">
            <span className="text-sm">Full name</span>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label className="block">
          <span className="text-sm">Email</span>
          <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {mode === 'forgot' && otpSent && (
          <label className="block">
            <span className="text-sm">6-digit code from your email</span>
            <input className={inputClass} inputMode="numeric" maxLength={6} value={otp} required
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          </label>
        )}
        {(mode !== 'forgot' || otpSent) && (
          <label className="block">
            <span className="text-sm">{mode === 'forgot' ? 'New password' : 'Password'}</span>
            <input className={inputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              required minLength={mode === 'login' ? undefined : 8} />
          </label>
        )}
        {mode === 'register' && (
          <>
            <LocationFields country={country} state={state} onChange={(c, s) => { setCountry(c); setState(s) }} />
            {country === INDIA && (
              <CityPincodeFields city={city} pincode={pincode} required={accountType === 'PUBLIC'}
                onChange={(c, p) => { setCity(c); setPincode(p) }} />
            )}
          </>
        )}
        {notice && <p className="text-sm text-safe">{notice}</p>}
        {error && <p className="text-sm text-gap-red">{error}</p>}
        <button disabled={busy} className="w-full bg-ink py-3 font-medium text-parchment hover:bg-rule disabled:opacity-40">
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'forgot' ? (otpSent ? 'Set new password' : 'Send code') : 'Create account'}
        </button>
      </form>
      {mode === 'login' && (
        <button onClick={() => { setMode('forgot'); setError(null); setNotice(null) }} className="mt-4 mr-4 text-sm text-rule underline">
          Forgot password?
        </button>
      )}
      <button
        onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setOtpSent(false); setNotice(null); setError(null) }}
        className="mt-4 text-sm text-rule underline"
      >
        {mode === 'login' ? 'New here? Create an account' : mode === 'forgot' ? 'Back to sign in' : 'Already registered? Sign in'}
      </button>
    </section>
  )
}
