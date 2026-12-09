import { useRef, useState } from 'react'
import type { DocSpec } from '../types/documents/types'
import { useStore } from '../store'
import { inputClass } from './LocationFields'

/** Shorter typed content is not worth an analysis. */
export const TEXT_MIN = 50

const fmt = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

export default function DocumentSlot({ spec, index }: { spec: DocSpec; index: number }) {
  const file = useStore((s) => s.files[spec.kind])
  const setFile = useStore((s) => s.setFile)
  const text = useStore((s) => s.texts[spec.kind] ?? '')
  const typing = useStore((s) => !!s.typing[spec.kind])
  const setText = useStore((s) => s.setText)
  const setTyping = useStore((s) => s.setTyping)
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  return (
    <div
      onDragOver={(e) => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) setFile(spec.kind, f) }}
      className={`border bg-white/50 p-5 transition-colors ${over ? 'border-gilt bg-gilt/10' : (typing ? text.trim().length >= TEXT_MIN : file) ? 'border-safe' : 'border-rule/40'}`}
    >
      <div className="flex items-baseline justify-between">
        <span className="font-serif text-gilt text-sm">№ {index + 1}</span>
        <span className="text-[11px] uppercase tracking-widest text-rule">{spec.required ? 'Required' : 'Optional'}</span>
      </div>
      <h3 className="mt-1 text-xl font-semibold">{spec.label}</h3>
      <p className="text-sm text-ink/60">{spec.hint}</p>

      <div className="mt-3 flex text-xs" role="group" aria-label={`${spec.label}: how to give it`}>
        {[false, true].map((on) => (
          <button
            key={String(on)}
            type="button"
            aria-pressed={typing === on}
            onClick={() => setTyping(spec.kind, on)}
            className={`border border-rule/50 px-3 py-1 ${typing === on ? 'bg-ink text-parchment' : 'bg-white/60 text-rule hover:text-ink'}`}
          >
            {on ? 'Type / paste' : 'Upload file'}
          </button>
        ))}
      </div>

      {typing ? (
        <>
          <textarea
            className={`${inputClass} mt-3`}
            rows={7}
            aria-label={`${spec.label} text`}
            value={text}
            onChange={(e) => setText(spec.kind, e.target.value)}
            placeholder={`Type or paste the content of ${spec.label} here (Hindi or English)`}
          />
          <p className="text-right text-xs text-ink/50">{text.length} characters</p>
        </>
      ) : file ? (
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-rule/30 pt-3 text-sm">
          <div className="min-w-0">
            <div className="truncate font-medium text-safe">{file.name}</div>
            <div className="text-ink/50">{fmt(file.size)}</div>
          </div>
          <button onClick={() => setFile(spec.kind, null)} className="text-gap-red hover:underline">Remove</button>
        </div>
      ) : (
        <button
          onClick={() => input.current?.click()}
          className="mt-4 w-full border border-dashed border-rule/50 py-6 text-sm text-rule hover:border-gilt hover:text-ink"
        >
          Drop file or <span className="underline">browse</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept=".pdf,.doc,.docx,.txt"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(spec.kind, f); e.target.value = '' }}
      />
    </div>
  )
}
