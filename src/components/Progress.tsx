import { useStore } from '../store'

export default function Progress() {
  const { progress, stage } = useStore()
  return (
    <section className="mx-auto max-w-xl py-24 text-center">
      <h2 className="text-2xl font-semibold">Reading the record…</h2>
      <p className="mt-2 text-ink/70">{stage}</p>
      <div className="mt-6 h-1.5 w-full bg-rule/20">
        <div className="h-full bg-gilt transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-xs text-ink/50">{progress}% — large judgments may take several minutes.</p>
    </section>
  )
}
