import { useEffect, useState } from 'react'
import { startLookup, type Court } from '../../lib/trackerApi'
import { errorMessage } from '../../lib/errors'

/**
 * Shows the court website's own captcha and asks the user to type it. The court asks for one on every search,
 * and the app never reads it by itself. Calls onSubmit(lookupId, text); a wrong text loads a new picture.
 */
export default function CaptchaStep({ court, busy, onSubmit, onCancel, submitLabel }: {
  court: Court
  busy: boolean
  onSubmit: (lookupId: string, captcha: string) => Promise<boolean>
  onCancel: () => void
  submitLabel: string
}) {
  const [lookup, setLookup] = useState<{ lookupId: string; captcha: string } | null>(null)
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    setText('')
    try {
      setLookup(await startLookup(court))
    } catch (e) {
      setLookup(null)
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [court]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!lookup || !text.trim()) return
    const ok = await onSubmit(lookup.lookupId, text.trim())
    // A court captcha works once: after any failed try, show a fresh one.
    if (!ok) await load()
  }

  return (
    <form onSubmit={submit} className="mt-4 border-l-4 border-gilt bg-parchment/60 p-4">
      <p className="text-sm text-ink/70">
        {court === 'SUPREME_COURT'
          ? 'The Supreme Court website shows a small sum in this picture. Type its answer (for 8 − 1, type 7).'
          : 'The court website asks everyone to type the characters in this picture.'}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {lookup ? (
          <img src={lookup.captcha} alt="Captcha from the court website" className="h-12 border border-rule/30 bg-white" />
        ) : (
          <div className="flex h-12 w-40 items-center justify-center border border-rule/30 bg-white text-xs text-ink/50">
            {loading ? 'Loading…' : 'No picture'}
          </div>
        )}
        <button type="button" onClick={load} disabled={loading || busy} className="text-sm text-rule underline disabled:opacity-40">
          New picture
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={court === 'SUPREME_COURT' ? 'Type the answer' : 'Type the characters'}
          aria-label="Captcha text"
          autoComplete="off"
          maxLength={12}
          className="w-48 border border-rule/40 bg-white px-3 py-2"
        />
        <button type="submit" disabled={!lookup || !text.trim() || busy}
          className="bg-ink px-5 py-2 font-medium text-parchment hover:bg-rule disabled:opacity-40">
          {busy ? 'Checking the court…' : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="px-3 py-2 text-sm text-ink/60 hover:text-ink">Cancel</button>
      </div>
      {error && <p className="mt-2 text-sm text-gap-red">{error}</p>}
    </form>
  )
}
