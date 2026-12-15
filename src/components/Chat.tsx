import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  chatAvailable, createChat, downloadChat, getChat, getModels, listChats, sendMessage, uploadFile,
  type ChatMessage, type ChatSummary, type ChatView, type ModelList, type ModelOption, type Side,
} from '../lib/chatApi'

const ACCEPT = '.pdf,.docx,.txt,.jpg,.jpeg,.png'
const MAX_BYTES = 100 * 1024 * 1024
const MODEL_KEY = 'cga.chatModel'

const badge = (m: ModelOption) => [m.free ? 'Free' : 'Paid', m.bestForComplex ? 'Best for complex cases' : ''].filter(Boolean).join(' · ')

const SIDES: { side: Side; label: string; group: string }[] = [
  { side: 'ACCUSED', label: 'I am the Accused (Defence)', group: 'Criminal case' },
  { side: 'PROSECUTION', label: 'I am the Prosecution', group: 'Criminal case' },
  { side: 'PLAINTIFF', label: 'I am the Plaintiff / Petitioner', group: 'Civil case' },
  { side: 'DEFENDANT', label: 'I am the Defendant / Respondent', group: 'Civil case' },
]

/** Claude-style chat: attach a file or type, get a plain-English draft, pick a side, get arguments, download. */
export default function Chat() {
  const [chat, setChat] = useState<ChatView | null>(null)
  const [history, setHistory] = useState<ChatSummary[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const [models, setModels] = useState<ModelList | null>(null)
  const [model, setModel] = useState<string>(() => localStorage.getItem(MODEL_KEY) ?? '')
  const fileInput = useRef<HTMLInputElement>(null)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!chatAvailable) return
    getModels().then((l) => {
      setModels(l)
      setModel((cur) => (l.models.some((m) => m.id === cur) ? cur : l.default))
    }).catch(() => {})
  }, [])
  useEffect(() => { if (chatAvailable) listChats().then(setHistory).catch(() => {}) }, [chat?.id, busy])
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages])

  if (!chatAvailable) {
    return <p className="mx-auto max-w-xl py-24 text-center text-ink/70">Chat needs the backend. Set <code>VITE_API_URL</code> and sign in.</p>
  }

  const pick = (f: File | null | undefined) => {
    if (!f) return
    if (f.size > MAX_BYTES) return setError(`${f.name} is larger than 100 MB`)
    if (!/\.(pdf|docx|txt|jpe?g|png)$/i.test(f.name)) return setError('Upload a PDF, DOCX, TXT, JPG or PNG file (save .doc as .docx first).')
    setError(null)
    setFile(f)
  }

  const open = async (id: string) => {
    try {
      const c = await getChat(id)
      setChat(c); setMessages(c.messages); setError(null)
    } catch (e) { setError((e as Error).message) }
  }

  const newChat = () => { setChat(null); setMessages([]); setText(''); setFile(null); setError(null) }

  /** Sends one message; `side` is set when the lawyer picks a side. */
  const send = async (content: string, side?: Side, attach?: File | null) => {
    if (busy) return
    setBusy(true); setError(null); setStatus('Starting…')
    let current = chat
    try {
      if (!current) { current = await createChat(); setChat(current) }
      if (attach) { setStatus('Uploading your file…'); current = await uploadFile(current.id, attach); setChat(current) }
      const shown = content || `Please read ${attach?.name ?? 'this'} and prepare a case brief.`
      setMessages((m) => [...m, { role: 'user', content: shown }, { role: 'assistant', content: '' }])
      setText(''); setFile(null)
      let failed: string | null = null
      await sendMessage(current.id, shown, side, model || undefined, (e) => {
        if (e.type === 'status') setStatus(e.text)
        else if (e.type === 'delta') {
          setStatus('')
          setMessages((m) => { const c = [...m]; const l = c[c.length - 1]; c[c.length - 1] = { ...l, content: l.content + e.text }; return c })
        } else if (e.type === 'sources') {
          setMessages((m) => { const c = [...m]; c[c.length - 1] = { ...c[c.length - 1], sources: e.items }; return c })
        } else if (e.type === 'done') {
          setMessages((m) => { const c = [...m]; c[c.length - 1] = { ...c[c.length - 1], model: e.model ?? model }; return c })
        } else if (e.type === 'error') failed = e.message
      })
      if (failed) throw new Error(failed)
      setChat(await getChat(current.id)) // side + saved messages
    } catch (e) {
      setError((e as Error).message)
      setMessages((m) => (m.length && m[m.length - 1].role === 'assistant' && !m[m.length - 1].content ? m.slice(0, -2) : m))
      if (text === '' && content) setText(content)
    } finally { setBusy(false); setStatus('') }
  }

  const download = async (format: 'pdf' | 'docx', index?: number) => {
    if (!chat) return
    const key = `${format}-${index ?? 'all'}`
    setSaving(key); setError(null)
    try { await downloadChat(chat.id, format, index) } catch (e) { setError((e as Error).message) } finally { setSaving(null) }
  }

  const last = messages.length - 1
  const askSide = !busy && !chat?.side && last >= 1 && messages[last].role === 'assistant' && messages[last].content.length > 0
  const canSend = !busy && (text.trim().length > 0 || !!file)
  const chosen = models?.models.find((m) => m.id === model)
  const complexPick = models?.models.find((m) => m.bestForComplex)
  const labelOf = (id?: string | null) => models?.models.find((m) => m.id === id)?.label ?? id

  return (
    <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
      <aside className="text-sm">
        <button onClick={newChat} className="w-full bg-ink px-3 py-2 font-medium text-parchment hover:bg-rule">+ New case</button>
        <ul className="mt-3 space-y-1">
          {history.map((h) => (
            <li key={h.id}>
              <button onClick={() => open(h.id)} className={`w-full truncate border px-2 py-1 text-left ${chat?.id === h.id ? 'border-ink bg-white/70' : 'border-transparent hover:border-rule/40'}`}>
                {h.title}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex min-h-[70vh] flex-col">
        {messages.length === 0 && (
          <div className="py-10">
            <h2 className="text-3xl font-semibold">Upload a case file. Get it explained.</h2>
            <p className="mt-3 max-w-2xl text-ink/70">
              Attach one PDF (or Word, text, photo) or just type the facts. You get a clear draft in simple English,
              then tell us which side you are on and get the arguments that side can make. Indian law and Indian judgments only.
              Every answer can be downloaded.
            </p>
          </div>
        )}

        <div className="flex-1 space-y-6">
          {messages.map((m, i) => m.role === 'user' ? (
            <div key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap border border-rule/30 bg-white/70 px-4 py-3">{m.content}</div>
          ) : (
            <article key={i} className="max-w-3xl">
              {m.content ? <div className="md"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown></div>
                : <p className="text-ink/50">{status || 'Thinking…'}</p>}
              {m.sources && m.sources.length > 0 && (
                <div className="mt-4 border-t border-rule/30 pt-3">
                  <p className="font-medium">Supreme Court judgments picked for this stage</p>
                  <ul className="mt-2 space-y-3">
                    {m.sources.map((s, k) => (
                      <li key={k} className="border border-rule/30 bg-white/60 p-3 text-sm">
                        <p className="font-medium">{s.title}</p>
                        <p className="text-ink/60">{s.court}{s.year ? ` · ${s.year}` : ''}{s.citation ? ` · ${s.citation}` : ''}</p>
                        {s.url && <a className="mt-1 inline-block text-rule underline" href={s.url} target="_blank" rel="noreferrer">Open judgment PDF</a>}
                        {s.passage && <p className="mt-2"><span className="font-medium">Why it was picked: </span>“{s.passage}”</p>}
                        <p className="mt-2 text-ink/70">
                          <span className="font-medium">How to find it: </span>
                          search “{s.query ?? s.title}” or paste the title into the Judgments search on sci.gov.in.
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {m.model && m.content && <p className="mt-2 text-xs text-ink/50">Answered by {labelOf(m.model)}</p>}
              {m.content && !(busy && i === last) && chat && (
                <div className="mt-3 flex gap-2 text-xs">
                  {(['pdf', 'docx'] as const).map((f) => (
                    <button key={f} onClick={() => download(f, i)} disabled={saving !== null}
                      className="border border-rule/50 bg-white/60 px-3 py-1 hover:border-ink disabled:opacity-50">
                      {saving === `${f}-${i}` ? 'Preparing…' : f === 'pdf' ? 'Download PDF' : 'Download Word'}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}

          {askSide && (
            <div className="max-w-3xl border border-gilt bg-gilt/10 p-4">
              <p className="font-medium">Which side are you on?</p>
              <p className="text-sm text-ink/70">Pick one and you get the arguments that side can make.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {SIDES.map((s) => (
                  <button key={s.side} onClick={() => send(`${s.label}. Please give me my arguments.`, s.side)}
                    className="border border-ink bg-white px-3 py-2 text-left hover:bg-ink hover:text-parchment">
                    <span className="block text-[11px] uppercase tracking-widest opacity-60">{s.group}</span>{s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.length > 0 && chat && !busy && (
            <button onClick={() => download('pdf')} disabled={saving !== null} className="text-sm underline">
              {saving === 'pdf-all' ? 'Preparing…' : 'Download the whole chat as PDF'}
            </button>
          )}
          <div ref={bottom} />
        </div>

        {error && <p className="mt-3 text-sm text-gap-red">{error}</p>}

        <form
          onSubmit={(e) => { e.preventDefault(); if (canSend) void send(text.trim(), undefined, file) }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}
          className="sticky bottom-0 mt-4 border border-rule/40 bg-white p-3"
        >
          {file && (
            <p className="mb-2 inline-flex items-center gap-2 border border-rule/30 px-2 py-1 text-sm">
              📎 {file.name}
              <button type="button" aria-label="Remove file" onClick={() => setFile(null)} className="text-ink/50 hover:text-gap-red">×</button>
            </p>
          )}
          <textarea
            value={text} rows={3} disabled={busy}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (canSend) void send(text.trim(), undefined, file) } }}
            placeholder={chat?.files.length || messages.length ? 'Ask anything about this case…' : 'Type or paste the facts here, or attach a file…'}
            className="w-full resize-none bg-transparent outline-none"
          />
          {models && models.models.length > 1 && (
            <div className="mb-2 border-t border-rule/20 pt-2 text-sm">
              <label className="flex flex-wrap items-center gap-2">
                <span className="font-medium">Model</span>
                <select value={model} disabled={busy} onChange={(e) => { setModel(e.target.value); localStorage.setItem(MODEL_KEY, e.target.value) }}
                  className="border border-rule/40 bg-white px-2 py-1">
                  {models.models.map((m) => <option key={m.id} value={m.id}>{m.label} · {badge(m)}</option>)}
                </select>
                {chosen && <span className={`px-2 py-0.5 text-xs ${chosen.free ? 'bg-safe text-white' : 'bg-ink/10'}`}>{chosen.free ? 'Free' : 'Paid'}</span>}
              </label>
              {chosen?.note && <p className="mt-1 text-xs text-ink/60">{chosen.note}</p>}
              {complexPick && chosen?.id !== complexPick.id && (
                <p className="mt-1 text-xs text-ink/60">For a complex case (long record, many witnesses, an appeal) choose <button type="button" className="underline" onClick={() => { setModel(complexPick.id); localStorage.setItem(MODEL_KEY, complexPick.id) }}>{complexPick.label}</button> ({complexPick.free ? 'free' : 'paid'}).</p>
              )}
              {chosen?.free && <p className="mt-1 text-xs text-gap-red">Free plans may let the provider learn from what you send. Use dummy or public documents only, not real client files.</p>}
            </div>
          )}
          <div className="flex items-center justify-between">
            <div>
              <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
              <button type="button" onClick={() => fileInput.current?.click()} disabled={busy}
                className="border border-rule/50 px-3 py-1 text-sm hover:border-ink">Attach file</button>
              <span className="ml-2 text-xs text-ink/50">PDF, Word, text, JPG, PNG</span>
            </div>
            <button type="submit" disabled={!canSend} className="bg-ink px-5 py-2 text-parchment hover:bg-rule disabled:opacity-40">
              {busy ? status || 'Working…' : 'Send'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
