import type { Source } from '../../lib/chatApi'

/** The judgments the AI was given: PDF link, why it was picked, and how to find it. */
export default function SourcesList({ sources }: { sources: Source[] }) {
  return (
    <div className="mt-5 border-t border-rule/30 pt-4">
      <p className="font-medium">Supreme Court judgments picked for this stage</p>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {sources.map((s, k) => (
          <li key={k} className="flex flex-col border border-rule/25 bg-white/70 p-3 text-sm transition hover:border-gilt hover:shadow">
            <p className="font-medium leading-snug">{s.title}</p>
            <p className="mt-0.5 text-xs text-ink/60">{[s.court, s.year, s.citation].filter(Boolean).join(' · ')}</p>
            {s.passage && <p className="mt-2 text-ink/80"><span className="font-medium">Why picked: </span>“{s.passage}”</p>}
            <p className="mt-2 text-xs text-ink/60">
              <span className="font-medium">How to find it: </span>
              search “{s.query ?? s.title}” or paste the title in the Judgments search on sci.gov.in.
            </p>
            {s.url && (
              <a className="mt-auto inline-block pt-3 font-medium text-rule underline" href={s.url} target="_blank" rel="noreferrer">
                Open judgment PDF ↗
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
