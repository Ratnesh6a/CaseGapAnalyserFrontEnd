import type { ChatSummary } from '../../lib/chatApi'

interface Props {
  history: ChatSummary[]
  activeId?: string
  onNew: () => void
  onOpen: (id: string) => void
}

export default function Sidebar({ history, activeId, onNew, onOpen }: Props) {
  return (
    <aside className="text-sm lg:sticky lg:top-6 lg:self-start">
      <button onClick={onNew}
        className="w-full bg-ink px-3 py-2.5 font-medium text-parchment transition hover:bg-rule active:scale-[0.98]">
        + New case
      </button>
      <p className="mb-1 mt-5 text-[11px] uppercase tracking-widest text-ink/50">Your cases</p>
      {history.length === 0 && <p className="text-ink/50">Nothing yet. Your cases will appear here.</p>}
      <ul className="max-h-[60vh] space-y-1 overflow-y-auto">
        {history.map((h) => (
          <li key={h.id}>
            <button onClick={() => onOpen(h.id)} title={h.title}
              className={`flex w-full items-center justify-between gap-2 border-l-2 px-2 py-1.5 text-left transition ${
                activeId === h.id ? 'border-gilt bg-white/80' : 'border-transparent hover:border-rule/40 hover:bg-white/50'}`}>
              <span className="truncate">{h.title}</span>
              {h.side && <span className="shrink-0 text-[10px] uppercase text-ink/40">{h.side.slice(0, 3)}</span>}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
