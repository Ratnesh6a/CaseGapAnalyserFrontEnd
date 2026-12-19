import type { Check } from '../../lib/chatApi'

/** Numbers and dates of the answer that the uploaded document does not have: check them before relying on them. */
export default function ChecksBox({ checks }: { checks: Check[] }) {
  return (
    <div role="note" className="mt-5 border border-amber-500/60 bg-amber-50 p-3 text-sm">
      <p className="font-medium text-amber-900">⚠ Check before you use: {checks.length === 1 ? 'this number does' : 'these numbers do'} not match your document</p>
      <ul className="mt-2 grid gap-1.5 text-ink/90">
        {checks.map((c, k) => (
          <li key={k}>
            The answer says <span className="font-semibold">{c.said}</span>
            {c.issue === 'mismatch' && c.record.length > 0 ? (
              <>
                ; the document has{' '}
                {c.record.map((r, j) => (
                  <span key={j}>
                    {j > 0 && ' or '}
                    <span className="font-semibold text-green-800">{r.text}</span>
                    {r.page ? <span className="text-ink/60"> (p. {r.page})</span> : null}
                  </span>
                ))}
              </>
            ) : (
              <span className="text-ink/70">; not found anywhere in the document</span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink/60">Checked automatically against the text read from your file. A scan can be misread, so confirm on the page.</p>
    </div>
  )
}
