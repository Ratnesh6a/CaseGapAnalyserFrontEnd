import type { ModelList } from '../../lib/chatApi'

interface Props {
  models: ModelList
  value: string
  disabled: boolean
  onChange: (id: string) => void
}

/** Lets the lawyer choose the model, with Free / Paid badges and a pointer to the best one for complex cases. */
export default function ModelPicker({ models, value, disabled, onChange }: Props) {
  const chosen = models.models.find((m) => m.id === value)
  const complex = models.models.find((m) => m.bestForComplex)
  return (
    <div className="border-t border-rule/20 pt-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">Model</span>
        <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
          className="border border-rule/40 bg-white px-2 py-1">
          {models.models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} · {m.free ? 'Free' : 'Paid'}{m.bestForComplex ? ' · Best for complex cases' : ''}
            </option>
          ))}
        </select>
        {chosen && (
          <span className={`px-2 py-0.5 text-xs ${chosen.free ? 'bg-safe text-white' : 'bg-ink/10'}`}>{chosen.free ? 'Free' : 'Paid'}</span>
        )}
      </div>
      {chosen?.note && <p className="mt-1 text-xs text-ink/60">{chosen.note}</p>}
      {complex && chosen?.id !== complex.id && (
        <p className="mt-1 text-xs text-ink/60">
          For a complex case (long record, many witnesses, an appeal) choose{' '}
          <button type="button" className="underline" onClick={() => onChange(complex.id)}>{complex.label}</button>{' '}
          ({complex.free ? 'free' : 'paid'}).
        </p>
      )}
      {chosen?.free && (
        <p className="mt-1 text-xs text-gap-red">
          Free plans may let the provider learn from what you send. Use dummy or public documents only, not real client files.
        </p>
      )}
    </div>
  )
}
