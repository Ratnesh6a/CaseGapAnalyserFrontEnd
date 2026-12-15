import type { Side } from '../../lib/chatApi'
import { SIDES } from './constants'

export default function SidePicker({ onPick }: { onPick: (label: string, side: Side) => void }) {
  return (
    <section className="animate-fade-up max-w-3xl border border-gilt bg-gilt/10 p-5">
      <p className="font-serif text-xl font-semibold">Which side are you on?</p>
      <p className="text-sm text-ink/70">Pick one and you get the arguments that side can make, with judgments to read.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {SIDES.map((s) => (
          <button key={s.side} onClick={() => onPick(`${s.label}. Please give me my arguments.`, s.side)}
            className="group border border-ink/80 bg-white px-4 py-3 text-left transition hover:-translate-y-0.5 hover:bg-ink hover:text-parchment hover:shadow-lg active:scale-[0.98]">
            <span className="block text-[11px] uppercase tracking-widest opacity-60">{s.group}</span>
            <span className="block font-medium">{s.label}</span>
            <span className="block text-xs opacity-60">{s.hint}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
