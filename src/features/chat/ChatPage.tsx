import { useEffect, useRef } from 'react'
import { chatAvailable } from '../../lib/chatApi'
import AssistantMessage from './AssistantMessage'
import Composer from './Composer'
import ModelPicker from './ModelPicker'
import SidePicker from './SidePicker'
import Sidebar from './Sidebar'
import Stepper from './Stepper'
import Welcome from './Welcome'
import { useChat } from './useChat'

/** Claude-style chat: attach a file or type, get a plain-English draft, pick a side, get arguments, download. */
export default function ChatPage() {
  const c = useChat()
  const bottom = useRef<HTMLDivElement>(null)
  const last = c.messages.length - 1

  // Follow the answer only while the reader is already near the bottom.
  useEffect(() => {
    const nearBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 220
    if (nearBottom) bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [c.messages, c.askSide])

  if (!chatAvailable) {
    return <p className="mx-auto max-w-xl py-24 text-center text-ink/70">Chat needs the backend. Set <code>VITE_API_URL</code> and sign in.</p>
  }
  const labelOf = (id?: string | null) => c.models?.models.find((m) => m.id === id)?.label ?? id

  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_1fr]">
      <Sidebar history={c.history} activeId={c.chat?.id} onNew={c.reset} onOpen={c.open} />

      <section className="flex min-h-[70vh] min-w-0 flex-col">
        {c.step >= 0 && <div className="mb-5"><Stepper step={c.step} /></div>}
        {c.messages.length === 0 && <Welcome onExample={c.setText} />}

        <div className="flex-1 space-y-7" aria-live="polite">
          {c.messages.map((m, i) => m.role === 'user' ? (
            <div key={i} className="animate-fade-up ml-auto max-w-[85%] whitespace-pre-wrap border border-rule/25 bg-white px-4 py-3 shadow-sm">
              {m.content}
            </div>
          ) : (
            <AssistantMessage key={i} message={m} index={i} status={c.status} saving={c.saving}
              streaming={c.busy && i === last} modelLabel={labelOf(m.model)} canDownload={!!c.chat} onDownload={c.download}
              onContinue={i === last && !c.busy ? () => c.send('Please continue your answer from exactly where it stopped.') : undefined} />
          ))}

          {c.askSide && <SidePicker onPick={(label, side) => c.send(label, side)} />}

          {c.messages.length > 0 && c.chat && !c.busy && (
            <button onClick={() => c.download('pdf')} disabled={c.saving !== null} className="text-sm underline">
              {c.saving === 'pdf-all' ? 'Preparing…' : 'Download the whole chat as PDF'}
            </button>
          )}
          <div ref={bottom} />
        </div>

        {c.error && (
          <p role="alert" className="mt-3 flex animate-fade-up items-start justify-between gap-3 border border-gap-red/40 bg-gap-red/5 px-3 py-2 text-sm text-gap-red">
            <span>{c.error}</span>
            <button aria-label="Dismiss" onClick={() => c.setError(null)}>×</button>
          </p>
        )}

        <Composer text={c.text} file={c.file} busy={c.busy} status={c.status} canSend={c.canSend}
          placeholder={c.chat?.files.length || c.messages.length ? 'Ask anything about this case…' : 'Type or paste the facts here, or attach a file…'}
          onText={c.setText} onFile={c.attach} onClearFile={() => c.setFile(null)}
          onSend={() => c.send(c.text.trim(), undefined, c.file)}>
          {c.models && c.models.models.length > 1 && (
            <ModelPicker models={c.models} value={c.model} disabled={c.busy} onChange={c.setModel} />
          )}
        </Composer>
      </section>
    </div>
  )
}
