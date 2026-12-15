import { useEffect, useState } from 'react'
import { pendingFeedback, sendFeedback, snoozeFeedback } from '../lib/api'
import type { PendingFeedback } from '../types/lawyers/types'
import { errorMessage } from '../lib/errors'

/**
 * When the user comes back after calling a lawyer: "Did you connect?" Yes → rate 1-5.
 * Checked once each time the signed-in app opens.
 */
export default function FeedbackPrompt() {
  const [queue, setQueue] = useState<PendingFeedback[]>([])
  const [step, setStep] = useState<'ask' | 'rate'>('ask')
  const [stars, setStars] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    pendingFeedback().then(setQueue).catch(() => {})
  }, [])

  const current = queue[0]
  if (!current) return null

  const next = () => {
    setQueue((q) => q.slice(1))
    setStep('ask')
    setStars(0)
    setError(null)
  }

  const act = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      next()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="fb-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
      <div className="w-full max-w-sm bg-parchment p-6 shadow-xl">
        <p className="text-xs uppercase tracking-widest text-gilt">Quick question</p>
        {step === 'ask' ? (
          <>
            <h2 id="fb-title" className="mt-1 text-xl">Did you connect with {current.lawyerName}?</h2>
            <p className="mt-1 text-sm text-ink/60">
              You called on {new Date(current.contactedAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}.
            </p>
            <div className="mt-5 flex gap-3">
              <button disabled={busy} onClick={() => setStep('rate')} className="flex-1 bg-ink py-2 text-parchment disabled:opacity-40">Yes</button>
              <button disabled={busy} onClick={() => act(() => sendFeedback(current.contactId, false))}
                className="flex-1 border border-rule py-2 disabled:opacity-40">No</button>
            </div>
          </>
        ) : (
          <>
            <h2 id="fb-title" className="mt-1 text-xl">Rate {current.lawyerName}</h2>
            <div className="mt-4 flex justify-center gap-1 text-4xl" role="radiogroup" aria-label="Rating out of 5">
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} role="radio" aria-checked={stars === i} aria-label={`${i} star${i > 1 ? 's' : ''}`}
                  onClick={() => setStars(i)} className={i <= stars ? 'text-gilt' : 'text-ink/20 hover:text-gilt/60'}>★</button>
              ))}
            </div>
            <button disabled={busy || stars === 0} onClick={() => act(() => sendFeedback(current.contactId, true, stars))}
              className="mt-5 w-full bg-ink py-2 text-parchment disabled:opacity-40">Submit rating</button>
          </>
        )}
        {error && <p className="mt-3 text-sm text-gap-red">{error}</p>}
        <button disabled={busy} onClick={() => act(() => snoozeFeedback(current.contactId))}
          className="mt-4 w-full text-center text-sm text-rule underline disabled:opacity-40">Ask me later</button>
      </div>
    </div>
  )
}
