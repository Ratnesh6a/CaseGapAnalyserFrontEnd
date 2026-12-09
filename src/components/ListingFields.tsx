import type { Dispatch, SetStateAction } from 'react'
import { INDIAN_STATES } from '../lib/courts'
import type { CaseType } from '../types/documents/types'
import type { LawyerProfileInput } from '../types/lawyers/types'
import { CityPincodeFields, inputClass } from './LocationFields'

/** The fields of a lawyer's directory listing; shared by the lawyer's own form and the admin's add/edit form. */
export default function ListingFields({ form, setForm }: {
  form: LawyerProfileInput
  setForm: Dispatch<SetStateAction<LawyerProfileInput>>
}) {
  const set = <K extends keyof LawyerProfileInput>(k: K, v: LawyerProfileInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const toggleArea = (a: CaseType) =>
    set('practiceAreas', form.practiceAreas.includes(a) ? form.practiceAreas.filter((x) => x !== a) : [...form.practiceAreas, a])

  const num = (k: 'experienceYears' | 'highCourtCases' | 'supremeCourtCases', label: string, max: number) => (
    <label className="block">
      <span className="text-sm">{label}</span>
      <input className={inputClass} type="number" min={0} max={max} value={form[k]} required
        onChange={(e) => set(k, Math.max(0, Number(e.target.value) || 0))} />
    </label>
  )

  return (
    <>
      <label className="block"><span className="text-sm">Name as enrolled</span>
        <input className={inputClass} value={form.name} onChange={(e) => set('name', e.target.value)} required maxLength={120} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="text-sm">Enrollment no.</span>
          <input className={inputClass} value={form.enrollmentNo} onChange={(e) => set('enrollmentNo', e.target.value)} required maxLength={40} placeholder="D/1234/2010" /></label>
        <label className="block"><span className="text-sm">Bar Council</span>
          <input className={inputClass} value={form.barCouncil} onChange={(e) => set('barCouncil', e.target.value)} maxLength={120} placeholder="Bar Council of Delhi" /></label>
      </div>
      <label className="block"><span className="text-sm">Contact number</span>
        <input className={inputClass} value={form.phone} onChange={(e) => set('phone', e.target.value)} required inputMode="tel" placeholder="98765 43210" /></label>
      <label className="block"><span className="text-sm">Office address</span>
        <input className={inputClass} value={form.address} onChange={(e) => set('address', e.target.value)} required maxLength={300} /></label>
      <label className="block"><span className="text-sm">State</span>
        <select className={inputClass} value={form.state} onChange={(e) => set('state', e.target.value)} required>
          <option value="" disabled>Select state</option>
          {INDIAN_STATES.map((s) => <option key={s.name}>{s.name}</option>)}
        </select></label>
      <CityPincodeFields city={form.city} pincode={form.pincode} required onChange={(c, p) => setForm((f) => ({ ...f, city: c, pincode: p }))} />
      <fieldset>
        <legend className="text-sm">Practice</legend>
        <div className="mt-1 flex gap-4 text-sm">
          {(['CRIMINAL', 'CIVIL'] as CaseType[]).map((a) => (
            <label key={a} className="flex items-center gap-2">
              <input type="checkbox" checked={form.practiceAreas.includes(a)} onChange={() => toggleArea(a)} />
              {a === 'CRIMINAL' ? 'Criminal' : 'Civil'}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-3 gap-3">
        {num('experienceYears', 'Years of practice', 70)}
        {num('highCourtCases', 'High Court cases', 100000)}
        {num('supremeCourtCases', 'Supreme Court cases', 100000)}
      </div>
    </>
  )
}
