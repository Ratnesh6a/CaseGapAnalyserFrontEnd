import { useStore } from '../store'
import { TIER_ORDER } from '../lib/courts'
import { orderPrecedents } from '../lib/api'
import type { Finding, Gap } from '../types/findings/types'
import type { Precedent } from '../types/precedents/types'
import LawyerSuggestions from './LawyerSuggestions'
import Provisions from './Provisions'

const sev = { high: 'High', medium: 'Medium', low: 'Low' } as const

function Card({ f, tone, gap }: { f: Finding; tone: 'safe' | 'gap'; gap?: Gap }) {
  const active = useStore((s) => s.activeGap)
  const setActive = useStore((s) => s.setActiveGap)
  const isGap = tone === 'gap'
  return (
    <article
      onClick={isGap ? () => setActive(active === f.id ? null : f.id) : undefined}
      className={`border-l-4 bg-white/60 p-4 ${isGap ? 'cursor-pointer border-gap-red hover:bg-white' : 'border-safe'} ${active === f.id ? 'ring-1 ring-gap-red' : ''}`}
    >
      <p className="leading-snug">{f.text}</p>
      <div className="mt-2 flex items-center justify-between gap-3 text-xs text-ink/60">
        <span><span className="font-semibold">Source:</span> {f.source}</span>
        {f.confidence != null && <span className="shrink-0">{Math.round(f.confidence * 100)}% confidence</span>}
      </div>
      {gap && (
        <div className="mt-2 border-t border-gap-red/20 pt-2 text-sm">
          <span className="mr-2 text-[11px] font-semibold uppercase tracking-widest text-gap-red">{sev[gap.severity]}</span>
          {gap.why}
        </div>
      )}
    </article>
  )
}

function PrecedentCard({ p, rank }: { p: Precedent; rank: number }) {
  return (
    <article className="border border-rule/30 bg-white/60 p-4 hover:border-gilt">
      <div className="flex items-baseline gap-2">
        <span className="text-xs text-gilt">#{rank}</span>
        {p.url
          ? <a href={p.url} target="_blank" rel="noreferrer" className="font-serif text-lg font-semibold hover:underline">{p.title}</a>
          : <span className="font-serif text-lg font-semibold">{p.title}</span>}
      </div>
      <div className="text-xs text-rule">{[p.court, p.year, p.citation].filter(Boolean).join(' · ')}</div>
      <p className="mt-2 text-sm">{p.relevance}</p>
      <div className="mt-2 space-y-0.5 border-t border-rule/20 pt-2 text-xs text-ink/60">
        <div><span className="font-semibold">Source:</span> {p.source}{p.url && <> · <a href={p.url} target="_blank" rel="noreferrer" className="underline">open</a></>}</div>
        {p.searchQuery && <div><span className="font-semibold">Found by searching:</span> “{p.searchQuery}”</div>}
      </div>
    </article>
  )
}

export default function Results() {
  const { result, reset, activeGap, user } = useStore()
  if (!result) return null
  const shown = orderPrecedents(activeGap ? result.precedents.filter((p) => p.gapIds.includes(activeGap)) : result.precedents)
  const rankOf = new Map(orderPrecedents(result.precedents).map((p, i) => [p.id, i + 1]))
  const groups = TIER_ORDER
    .map((tier) => ({ tier, items: shown.filter((p) => p.tier === tier) }))
    .filter((g) => g.items.length)
  const hasJudgment = result.documents.some((d) => d.type === 'JUDGMENT')
  const gapText = new Map([
    ...result.gaps.map((g) => [g.id, g.text] as const),
    ...(result.provisions?.items ?? []).map((p) => [p.id, `${p.citation}: ${p.title}`] as const),
  ])

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-gilt">
            Gap analysis · {result.caseType === 'CIVIL' ? 'Civil' : 'Criminal'} case
          </p>
          <h2 className="text-3xl font-semibold">{result.caseTitle}</h2>
          {result.state && (
            <p className="text-sm text-ink/60">
              Ranked for {result.state}: Supreme Court → {result.highCourt ?? 'selected High Court'} → other High Courts → other courts & tribunals
            </p>
          )}
        </div>
        <button onClick={reset} className="border border-rule px-4 py-2 text-sm text-rule hover:bg-rule hover:text-parchment">New analysis</button>
      </div>

      {result.documents.length > 0 && (
        <p className="mt-4 text-xs text-ink/60">
          <span className="font-semibold">Read from:</span> {result.documents.map((d) => `${d.type}: ${d.fileName}`).join(' · ')}
        </p>
      )}

      {result.provisions && <Provisions review={result.provisions} caseType={result.caseType} hasJudgment={hasJudgment} />}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="flex items-center justify-between border-b-2 border-safe pb-2 text-xl text-safe">
            {hasJudgment ? 'Facts on record' : 'Key facts'} <span className="font-sans text-sm">{result.onRecord.length}</span>
          </h3>
          <div className="mt-3 space-y-3">{result.onRecord.map((f) => <Card key={f.id} f={f} tone="safe" />)}</div>
        </div>
        <div>
          <h3 className="flex items-center justify-between border-b-2 border-gap-red pb-2 text-xl text-gap-red">
            {hasJudgment ? 'Gaps in judgment' : 'Weak points & missing links'} <span className="font-sans text-sm">{result.gaps.length}</span>
          </h3>
          <div className="mt-3 space-y-3">{result.gaps.map((g) => <Card key={g.id} f={g} gap={g} tone="gap" />)}</div>
        </div>
      </div>

      <div className="mt-10">
        <h3 className="border-b border-rule pb-2 text-xl">
          Relevant precedents
          {activeGap && <button onClick={() => useStore.getState().setActiveGap(null)} className="ml-3 font-sans text-xs text-rule underline">show all</button>}
        </h3>
        {groups.length === 0 && <p className="mt-3 text-sm text-ink/50">No precedents found.</p>}
        {groups.map((g) => (
          <div key={g.tier} className="mt-5">
            <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-rule">
              {g.items[0].tierLabel} <span className="font-normal text-ink/50">{g.items.length}</span>
            </h4>
            <div className="grid gap-3 md:grid-cols-2">
              {g.items.map((p) => <PrecedentCard key={p.id} p={p} rank={rankOf.get(p.id) ?? 0} />)}
            </div>
          </div>
        ))}
      </div>

      {/* Lawyers analysing their own cases don't need other lawyers suggested. */}
      {user?.role !== 'LAWYER' && user?.role !== 'CLERK' && (
        <LawyerSuggestions caseId={result.caseId} caseType={result.caseType} />
      )}

      {result.searches.length > 0 && (
        <div className="mt-10">
          <h3 className="border-b border-rule pb-2 text-xl">Searches run <span className="font-sans text-sm text-ink/50">{result.searches.length}</span></h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-widest text-ink/50">
                <tr><th className="py-2 pr-4">Query</th><th className="pr-4">Source</th><th className="pr-4">Court filter</th><th className="pr-4">For</th><th className="text-right">Results</th></tr>
              </thead>
              <tbody>
                {result.searches.map((s, i) => (
                  <tr key={i} className="border-t border-rule/20 align-top">
                    <td className="py-2 pr-4">“{s.query}”</td>
                    <td className="pr-4">{s.source}</td>
                    <td className="pr-4">{s.courtFilter ?? 'All courts'}</td>
                    <td className="pr-4 text-ink/70">{s.gapId ? gapText.get(s.gapId) ?? s.gapId : '—'}</td>
                    <td className="text-right">{s.resultCount ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
