import { STEPS } from './constants'

/** Where the lawyer is: Upload → Draft → Pick a side → Arguments. */
export default function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" aria-label="Progress">
      {STEPS.map((label, i) => {
        const state = i < step ? 'done' : i === step ? 'now' : 'next'
        return (
          <li key={label} className="flex items-center gap-2" aria-current={state === 'now' ? 'step' : undefined}>
            <span className={`grid h-5 w-5 place-items-center rounded-full border text-[10px] transition-colors duration-500 ${
              state === 'done' ? 'border-safe bg-safe text-white' : state === 'now' ? 'border-gilt bg-gilt text-ink' : 'border-ink/20 text-ink/40'}`}>
              {state === 'done' ? '✓' : i + 1}
            </span>
            <span className={state === 'next' ? 'text-ink/40' : 'font-medium'}>{label}</span>
            {i < STEPS.length - 1 && <span className={`h-px w-6 ${i < step ? 'bg-safe' : 'bg-ink/15'}`} />}
          </li>
        )
      })}
    </ol>
  )
}
