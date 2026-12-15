import { useEffect, useState, type FormEvent } from 'react'
import { fetchMyListing, saveMyListing } from '../lib/api'
import type { LawyerListing, LawyerProfileInput } from '../types/lawyers/types'
import type { User } from '../types/user/types'
import ListingFields from './ListingFields'
import { errorMessage } from '../lib/errors'

const STATUS: Record<LawyerListing['status'], { text: string; cls: string }> = {
  PENDING_VERIFICATION: { text: 'Waiting for verification by our team', cls: 'bg-gilt/30' },
  LISTED: { text: 'Listed: shown to users near you', cls: 'bg-safe/20' },
  NOT_PAID: { text: 'Verified, not listed: monthly subscription needed', cls: 'bg-gap-red/10' },
}

const empty = (u: User): LawyerProfileInput => ({
  name: u.name, phone: '', address: '', city: u.city ?? '', state: u.state ?? '', pincode: u.pincode ?? '',
  practiceAreas: ['CRIMINAL'], enrollmentNo: '', barCouncil: '', experienceYears: 0, highCourtCases: 0, supremeCourtCases: 0,
})

/** A lawyer's own directory listing: what users see when lawyers are suggested to them. */
export default function LawyerListingForm({ user }: { user: User }) {
  const [listing, setListing] = useState<LawyerListing | null>(null)
  const [form, setForm] = useState<LawyerProfileInput>(empty(user))
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchMyListing().then((l) => { if (l) { setListing(l); setForm({ ...l, barCouncil: l.barCouncil ?? '' }) } }).catch(() => {})
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    setError(null)
    try {
      const l = await saveMyListing(form)
      setListing(l)
      setMsg(l.verified ? 'Saved.' : 'Saved. Our team will verify your details before you are listed.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 border border-rule/30 bg-white/60 p-4">
      <h3 className="text-lg">Your lawyer listing</h3>
      {listing ? (
        <p className={`px-3 py-2 text-sm ${STATUS[listing.status].cls}`}>
          {STATUS[listing.status].text}
          {listing.status === 'LISTED' && listing.listedUntil && ` until ${new Date(listing.listedUntil).toLocaleDateString('en-IN', { dateStyle: 'medium' })}`}
          {listing.rating != null && ` · Rated ${listing.rating.toFixed(1)}/5 by ${listing.ratingCount}`}
        </p>
      ) : (
        <p className="text-sm text-ink/60">Get suggested to people near you who need a lawyer. Listing is a monthly subscription, after verification.</p>
      )}
      <ListingFields form={form} setForm={setForm} />
      <p className="text-xs text-ink/50">Changing any detail sends your listing back for verification.</p>
      <button disabled={busy || form.practiceAreas.length === 0} className="bg-ink px-5 py-2 text-sm text-parchment disabled:opacity-40">
        {busy ? 'Saving…' : listing ? 'Save changes' : 'Submit for verification'}
      </button>
      {msg && <p className="text-sm text-safe">{msg}</p>}
      {error && <p className="text-sm text-gap-red">{error}</p>}
    </form>
  )
}
