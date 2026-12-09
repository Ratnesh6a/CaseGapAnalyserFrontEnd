import { docSpecs, useStore } from '../store'
import { INDIAN_STATES, findState } from '../lib/courts'
import type { CaseType, DocKind } from '../types/documents/types'
import DocumentSlot, { TEXT_MIN } from './DocumentSlot'
import { inputClass } from './LocationFields'

const CASE_TYPES: { value: CaseType; label: string; hint: string }[] = [
  { value: 'CRIMINAL', label: 'Criminal', hint: 'FIR, trial, conviction or acquittal' },
  { value: 'CIVIL', label: 'Civil', hint: 'Property, contract, money, family, injunction' },
]

const INTRO: Record<CaseType, string> = {
  CRIMINAL: 'Upload the FIR and the judgment. Add civil documents and additional facts to sharpen the gap analysis.',
  CIVIL: 'Upload the judgment or decree and the pleadings (plaint, written statement, issues, evidence). Add a connected FIR or additional facts if you have them.',
}

export default function UploadPanel() {
  const files = useStore((s) => s.files)
  const run = useStore((s) => s.run)
  const texts = useStore((s) => s.texts)
  const typing = useStore((s) => s.typing)
  const error = useStore((s) => s.error)
  const user = useStore((s) => s.user)
  const caseType = useStore((s) => s.caseType)
  const setCaseType = useStore((s) => s.setCaseType)
  const caseState = useStore((s) => s.caseState)
  const setCaseState = useStore((s) => s.setCaseState)

  // Pre-filled with the user's own state; they can pick any other for this case.
  const state = caseState || (findState(user?.state) ? user!.state! : '')
  const hc = findState(state)?.highCourt
  const specs = docSpecs(caseType)
  const required = specs.filter((d) => d.required)
  const length = (k: DocKind) => (typing[k] ? (texts[k]?.trim().length ?? 0) : 0)
  const has = (k: DocKind) => (typing[k] ? length(k) >= TEXT_MIN : !!files[k])
  const docsReady = required.every((d) => has(d.kind))
  // Typed additional facts are enough on their own: analysed without a judgment.
  const factsOnly = length('facts') >= TEXT_MIN
  const tooShort = specs.filter((d) => length(d.kind) > 0 && length(d.kind) < TEXT_MIN)
  const enough = (docsReady || factsOnly) && tooShort.length === 0
  const ready = enough && !!hc

  return (
    <section>
      <h2 className="text-3xl font-semibold">Submit the record</h2>

      <fieldset className="mt-4">
        <legend className="font-medium">What kind of case is it?</legend>
        <div className="mt-2 flex flex-wrap gap-3">
          {CASE_TYPES.map((t) => (
            <label
              key={t.value}
              className={`cursor-pointer border px-4 py-2 ${caseType === t.value ? 'border-ink bg-ink text-parchment' : 'border-rule/40 bg-white/60 hover:border-ink'}`}
            >
              <input type="radio" name="caseType" value={t.value} checked={caseType === t.value}
                onChange={() => setCaseType(t.value)} className="sr-only" />
              <span className="font-medium">{t.label}</span>
              <span className={`block text-xs ${caseType === t.value ? 'text-parchment/70' : 'text-ink/60'}`}>{t.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="mt-4 max-w-2xl text-ink/70">{INTRO[caseType]}</p>
      <p className="mt-1 max-w-2xl text-ink/70">For each document, upload the file or type/paste its content. With no documents at all, just type under Additional Facts.</p>

      <div className="mt-6 max-w-xl border border-rule/30 bg-white/60 p-4">
        <label className="block">
          <span className="font-medium">Which state’s High Court judgments do you want?</span>
          <select className={`${inputClass} mt-1`} value={state} onChange={(e) => setCaseState(e.target.value)} required>
            <option value="" disabled>Select a state</option>
            {INDIAN_STATES.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.highCourt})</option>)}
          </select>
        </label>
        <ol className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink/70">
          <li className="bg-ink px-2 py-1 text-parchment">1 · Supreme Court</li>
          <li aria-hidden>→</li>
          <li className="bg-gilt/80 px-2 py-1 text-ink">2 · {hc ?? 'Selected High Court'}</li>
          <li aria-hidden>→</li>
          <li className="border border-rule/40 px-2 py-1">3 · Other High Courts</li>
          <li aria-hidden>→</li>
          <li className="border border-rule/40 px-2 py-1">4 · Other courts & tribunals</li>
        </ol>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {specs.map((s, i) => <DocumentSlot key={s.kind} spec={s} index={i} />)}
      </div>
      {error && <p className="mt-4 text-sm text-gap-red">{error}</p>}
      <button
        disabled={!ready}
        onClick={() => { if (!caseState) setCaseState(state); run() }}
        className="mt-6 bg-ink px-8 py-3 font-medium text-parchment transition hover:bg-rule disabled:cursor-not-allowed disabled:opacity-40"
      >
        Analyze gaps
      </button>
      {tooShort.length > 0 && (
        <span className="ml-4 text-sm text-ink/50">
          Type at least {TEXT_MIN} characters in {tooShort.map((d) => d.label).join(', ')}.
        </span>
      )}
      {tooShort.length === 0 && !docsReady && !factsOnly && (
        <span className="ml-4 text-sm text-ink/50">
          {required.map((d) => d.label).join(' and ')} are needed (upload or type), or type Additional Facts.
        </span>
      )}
      {enough && !hc && <span className="ml-4 text-sm text-ink/50">Select a state for High Court judgments.</span>}
    </section>
  )
}
