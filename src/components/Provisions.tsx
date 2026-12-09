import { useStore } from '../store'
import type { CaseType } from '../types/documents/types'
import type { IngredientStatus, Provision, ProvisionReview, ProvisionStatus } from '../types/provisions/types'

const STATUS: Record<ProvisionStatus, { label: string; tone: string }> = {
  APPLIED_NOT_MADE_OUT: { label: 'Applied · not made out', tone: 'border-gap-red text-gap-red' },
  NOT_APPLIED: { label: 'Not applied · facts support it', tone: 'border-gilt text-gilt' },
  APPLIED: { label: 'Applied · made out', tone: 'border-safe text-safe' },
  NOT_IN_LIST: { label: 'Applied · not checked', tone: 'border-ink/30 text-ink/50' },
}

const INGREDIENT: Record<IngredientStatus, { mark: string; label: string; tone: string }> = {
  SUPPORTED: { mark: '✓', label: 'Supported', tone: 'text-safe' },
  NOT_DISCUSSED: { mark: '!', label: 'On record, not discussed in judgment', tone: 'text-gap-red' },
  NO_EVIDENCE: { mark: '✗', label: 'No evidence on record', tone: 'text-gap-red' },
  NOT_CHECKED: { mark: '?', label: 'Not checked', tone: 'text-ink/40' },
}

function ProvisionCard({ p, hasJudgment }: { p: Provision; hasJudgment: boolean }) {
  const active = useStore((s) => s.activeGap)
  const setActive = useStore((s) => s.setActiveGap)
  const st = !hasJudgment && p.status === 'NOT_APPLIED'
    ? { ...STATUS[p.status], label: 'Not yet invoked · facts support it' }
    : STATUS[p.status]
  const checkable = p.status !== 'NOT_IN_LIST'
  return (
    <article
      onClick={checkable ? () => setActive(active === p.id ? null : p.id) : undefined}
      className={`border-l-4 bg-white/60 p-4 ${st.tone.split(' ')[0]} ${checkable ? 'cursor-pointer hover:bg-white' : ''} ${active === p.id ? 'ring-1 ring-rule' : ''}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-serif text-lg font-semibold">{p.citation}</span>
        <span className={`border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-widest ${st.tone}`}>{st.label}</span>
      </div>
      {p.title !== p.citation && <div className="text-sm text-ink/70">{p.title}</div>}

      <div className="mt-2 text-xs text-ink/60">
        {p.citedAs
          ? <><span className="font-semibold">Invoked as:</span> “{p.citedAs}”{p.citedIn.length > 0 && <> · {p.citedIn.map((c) => c.source).join(' · ')}</>}</>
          : <span className="font-semibold">{hasJudgment ? 'Never invoked in the record' : 'Not mentioned in the facts given'}</span>}
      </div>

      {p.ingredients.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-rule/20 pt-2 text-sm">
          {p.ingredients.map((i, n) => {
            const s = INGREDIENT[i.status]
            return (
              <li key={n} className="flex gap-2">
                <span className={`w-4 shrink-0 text-center font-bold ${s.tone}`} title={s.label}>{s.mark}</span>
                <div>
                  <p className="leading-snug">{i.text}</p>
                  <p className={`text-xs ${s.tone}`}>{s.label}</p>
                  {i.evidence.map((e, k) => (
                    <p key={k} className="text-xs text-ink/60">“{e.text}” <span className="text-ink/45">({e.source})</span></p>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {p.note && <p className="mt-2 border-t border-rule/20 pt-2 text-sm">{p.note}</p>}
      {checkable && <p className="mt-2 text-xs text-rule">Click to see judgments for this provision</p>}
    </article>
  )
}

export default function Provisions({ review, caseType, hasJudgment }: { review: ProvisionReview; caseType: CaseType; hasJudgment: boolean }) {
  const criminal = caseType !== 'CIVIL'
  const counts = (s: ProvisionStatus) => review.items.filter((p) => p.status === s).length
  return (
    <div className="mt-8">
      <h3 className="flex items-center justify-between border-b-2 border-rule pb-2 text-xl">
        {criminal ? 'Sections check' : 'Provisions check'}
        <span className="font-sans text-sm text-ink/60">
          {counts('APPLIED_NOT_MADE_OUT')} not made out · {counts('NOT_APPLIED')} {hasJudgment ? 'not applied' : 'not yet invoked'} · {counts('APPLIED')} made out
        </span>
      </h3>
      {criminal && (
        <p className="mt-2 text-sm text-ink/70">
          <span className="font-semibold">{review.regime ? `${review.regime} applies.` : 'BNS or IPC: not settled by the record.'}</span>{' '}
          {review.regimeReason}
        </p>
      )}
      {review.items.length === 0
        ? <p className="mt-3 text-sm text-ink/50">No {criminal ? 'sections' : 'provisions'} could be matched from the record.</p>
        : <div className="mt-3 grid gap-3 md:grid-cols-2">{review.items.map((p) => <ProvisionCard key={p.id} p={p} hasJudgment={hasJudgment} />)}</div>}
      <p className="mt-2 text-xs text-ink/45">
        Matched against a fixed list of provisions and their ingredients. Verify each section against the bare Act before relying on it.
      </p>
    </div>
  )
}
