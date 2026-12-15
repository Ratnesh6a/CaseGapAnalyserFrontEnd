import { EXAMPLES } from './constants'

const STEPS = [
  ['1', 'Attach a file or type', 'PDF, Word, text, photo. One file is enough.'],
  ['2', 'Read the draft', 'The case in plain English, with the right sections.'],
  ['3', 'Pick your side', 'Accused, Prosecution, Plaintiff or Defendant.'],
  ['4', 'Get the arguments', 'With real Supreme Court judgments and PDF links.'],
]

export default function Welcome({ onExample }: { onExample: (text: string) => void }) {
  return (
    <div className="animate-fade-up py-8">
      <h2 className="font-serif text-4xl font-semibold leading-tight">
        Upload a case file.<br /><span className="text-gilt">Get it explained.</span>
      </h2>
      <p className="mt-4 max-w-2xl text-ink/70">
        Written for lawyers, simple enough for anyone. Indian law and Indian judgments only. Every answer can be downloaded.
      </p>
      <ol className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map(([n, title, body], i) => (
          <li key={n} style={{ animationDelay: `${i * 80}ms` }}
            className="animate-fade-up border border-rule/20 bg-white/60 p-4 opacity-0 transition hover:-translate-y-0.5 hover:border-gilt hover:shadow-md [animation-fill-mode:forwards]">
            <span className="font-serif text-2xl text-gilt">{n}</span>
            <p className="mt-1 font-medium">{title}</p>
            <p className="mt-1 text-sm text-ink/60">{body}</p>
          </li>
        ))}
      </ol>
      <p className="mb-2 mt-8 text-[11px] uppercase tracking-widest text-ink/50">Try one</p>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((e) => (
          <button key={e} onClick={() => onExample(e)}
            className="border border-rule/30 bg-white/60 px-3 py-1.5 text-sm transition hover:border-ink hover:bg-white">
            {e}
          </button>
        ))}
      </div>
    </div>
  )
}
