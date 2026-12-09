import { COUNTRIES, INDIA, INDIAN_STATES, findState } from '../lib/courts'

const input = 'w-full border border-rule/40 bg-white/70 px-3 py-2 focus:border-gilt focus:outline-none'

/** Country + state. For India the state is a list, because it decides which High Court ranks second. */
export default function LocationFields({
  country, state, onChange,
}: {
  country: string
  state: string
  onChange: (country: string, state: string) => void
}) {
  const india = country === INDIA
  const hc = india ? findState(state)?.highCourt : undefined
  return (
    <>
      <label className="block">
        <span className="text-sm">Country</span>
        <select className={input} value={country} onChange={(e) => onChange(e.target.value, '')} required>
          {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="text-sm">State / Union Territory</span>
        {india ? (
          <select className={input} value={state} onChange={(e) => onChange(country, e.target.value)} required>
            <option value="" disabled>Select your state</option>
            {INDIAN_STATES.map((s) => <option key={s.name}>{s.name}</option>)}
          </select>
        ) : (
          <input className={input} value={state} onChange={(e) => onChange(country, e.target.value)} required maxLength={80} />
        )}
        <span className="mt-1 block text-xs text-ink/60">
          {hc
            ? `Default for new cases: Supreme Court, then ${hc}, then other High Courts. You can pick a different state per case.`
            : 'You can pick the High Court state for each case.'}
        </span>
      </label>
    </>
  )
}

/** City + PIN code: lawyer suggestions start from the PIN code, then the city. */
export function CityPincodeFields({
  city, pincode, onChange, required = false,
}: {
  city: string
  pincode: string
  onChange: (city: string, pincode: string) => void
  required?: boolean
}) {
  return (
    <div className="grid grid-cols-[1fr_9rem] gap-3">
      <label className="block">
        <span className="text-sm">City</span>
        <input className={input} value={city} onChange={(e) => onChange(e.target.value, pincode)} maxLength={80} required={required} />
      </label>
      <label className="block">
        <span className="text-sm">PIN code</span>
        <input className={input} value={pincode} inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6}
          title="6-digit PIN code" onChange={(e) => onChange(city, e.target.value.replace(/\D/g, ''))} required={required} />
      </label>
    </div>
  )
}

export { input as inputClass }
