import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ACCEPT } from './constants'

interface Props {
  text: string
  file: File | null
  busy: boolean
  status: string
  canSend: boolean
  placeholder: string
  children?: ReactNode
  onText: (t: string) => void
  onFile: (f: File | null | undefined) => void
  onClearFile: () => void
  onSend: () => void
}

export default function Composer({ text, file, busy, status, canSend, placeholder, children, onText, onFile, onClearFile, onSend }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const [dragging, setDragging] = useState(false)

  // Grow with the text, up to a limit.
  useEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`
  }, [text])

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (canSend) onSend() }}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files[0]) }}
      className={`sticky bottom-3 z-10 mt-4 border bg-white p-3 shadow-lg transition ${dragging ? 'border-gilt ring-2 ring-gilt/40' : 'border-rule/40'}`}
    >
      {dragging && <p className="mb-2 text-center text-sm font-medium text-gilt">Drop your file here</p>}
      {file && (
        <p className="mb-2 inline-flex animate-fade-up items-center gap-2 border border-rule/30 bg-parchment/60 px-2 py-1 text-sm">
          📎 {file.name} <span className="text-xs text-ink/50">{(file.size / 1024).toFixed(0)} KB</span>
          <button type="button" aria-label="Remove file" onClick={onClearFile} className="text-ink/50 hover:text-gap-red">×</button>
        </p>
      )}
      <textarea ref={area} value={text} rows={2} disabled={busy} aria-label="Your message" placeholder={placeholder}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (canSend) onSend() } }}
        className="w-full resize-none bg-transparent outline-none" />
      {children}
      <div className="mt-2 flex items-center justify-between">
        <div>
          <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
          <button type="button" onClick={() => input.current?.click()} disabled={busy}
            className="border border-rule/50 px-3 py-1 text-sm transition hover:border-ink">Attach file</button>
          <span className="ml-2 hidden text-xs text-ink/50 sm:inline">PDF, Word, text, JPG, PNG · or drag it here</span>
        </div>
        <button type="submit" disabled={!canSend}
          className="bg-ink px-5 py-2 text-parchment transition hover:bg-rule active:scale-95 disabled:opacity-40">
          {busy ? status || 'Working…' : 'Send'}
        </button>
      </div>
    </form>
  )
}
