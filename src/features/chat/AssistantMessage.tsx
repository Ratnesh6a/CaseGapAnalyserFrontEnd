import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { ChatMessage } from '../../lib/chatApi'
import ChecksBox from './ChecksBox'
import SourcesList from './SourcesList'

interface Props {
  message: ChatMessage
  streaming: boolean
  status: string
  modelLabel?: string | null
  saving: string | null
  index: number
  canDownload: boolean
  onDownload: (format: 'pdf' | 'docx', index: number) => void
  /** Set on the last answer when it stopped before the end: asks the chat to carry on. */
  onContinue?: () => void
}

export default function AssistantMessage({ message, streaming, status, modelLabel, saving, index, canDownload, onDownload, onContinue }: Props) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <article className="animate-fade-up max-w-3xl border-l-2 border-gilt/60 pl-4">
      {message.content ? (
        <div className={`md ${streaming ? 'streaming' : ''}`}>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-ink/60" role="status">
          <span className="flex gap-1">{[0, 1, 2].map((d) => (
            <span key={d} style={{ animationDelay: `${d * 150}ms` }} className="h-1.5 w-1.5 animate-bounce rounded-full bg-gilt" />
          ))}</span>
          {status || 'Thinking…'}
        </div>
      )}

      {message.incomplete && !streaming && (
        <div role="note" className="mt-4 flex flex-wrap items-center gap-3 border border-rule/40 bg-white/70 p-3 text-sm">
          <span>This answer stopped before the end.</span>
          {onContinue && (
            <button onClick={onContinue} className="bg-ink px-4 py-1.5 font-medium text-parchment hover:bg-rule">
              Continue ▸
            </button>
          )}
        </div>
      )}

      {message.checks && message.checks.length > 0 && <ChecksBox checks={message.checks} />}

      {message.sources && message.sources.length > 0 && <SourcesList sources={message.sources} />}

      {message.content && !streaming && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {canDownload && (['pdf', 'docx'] as const).map((f) => (
            <button key={f} onClick={() => onDownload(f, index)} disabled={saving !== null}
              className="border border-rule/40 bg-white/70 px-3 py-1 transition hover:border-ink hover:bg-white disabled:opacity-50">
              {saving === `${f}-${index}` ? 'Preparing…' : f === 'pdf' ? '⬇ PDF' : '⬇ Word'}
            </button>
          ))}
          <button onClick={copy} className="border border-rule/40 bg-white/70 px-3 py-1 transition hover:border-ink hover:bg-white">
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
          {message.model && <span className="ml-1 text-ink/50">Answered by {modelLabel ?? message.model}</span>}
        </div>
      )}
    </article>
  )
}
