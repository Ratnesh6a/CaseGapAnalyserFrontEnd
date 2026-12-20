import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppError, ErrorCode, appError } from '../../lib/errors'
import {
  chatAvailable, createChat, downloadChat, getChat, getModels, listChats, sendMessage, uploadFile,
  type ChatMessage, type ChatSummary, type ChatView, type ModelList, type Side,
} from '../../lib/chatApi'
import { FILE_PATTERN, MAX_BYTES, MODEL_KEY } from './constants'

/** All the state and actions of the chat screen, so the components only draw. */
export function useChat() {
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
  const [model, setModelState] = useState<string>(() => localStorage.getItem(MODEL_KEY) ?? '')

  const setModel = useCallback((id: string) => {
    setModelState(id)
    localStorage.setItem(MODEL_KEY, id)
  }, [])

  useEffect(() => {
    if (!chatAvailable) return
    getModels()
      .then((l) => {
        setModels(l)
        setModelState((cur) => (l.models.some((m) => m.id === cur) ? cur : l.default))
      })
      .catch(() => {})
  }, [])
  useEffect(() => {
    if (chatAvailable) listChats().then(setHistory).catch(() => {})
  }, [chat?.id, busy])

  const attach = useCallback((f: File | null | undefined) => {
    if (!f) return
    if (f.size > MAX_BYTES) return setError(appError(ErrorCode.FILE_NAMED_TOO_LARGE, f.name).message)
    if (!FILE_PATTERN.test(f.name)) return setError(appError(ErrorCode.CHAT_FILE_TYPE_NOT_ALLOWED).message)
    setError(null)
    setFile(f)
  }, [])

  const open = useCallback(async (id: string) => {
    try {
      const c = await getChat(id)
      setChat(c); setMessages(c.messages); setError(null)
    } catch (e) { setError((e as Error).message) }
  }, [])

  const reset = useCallback(() => {
    setChat(null); setMessages([]); setText(''); setFile(null); setError(null)
  }, [])

  const patchLast = (change: (m: ChatMessage) => ChatMessage) =>
    setMessages((all) => (all.length ? [...all.slice(0, -1), change(all[all.length - 1])] : all))

  /** Sends one message; `side` is set when the lawyer picks a side. */
  const send = useCallback(async (content: string, side?: Side, attachment?: File | null) => {
    if (busy) return
    setBusy(true); setError(null); setStatus('Starting…')
    let current = chat
    try {
      if (!current) { current = await createChat(); setChat(current) }
      if (attachment) { setStatus('Uploading your file…'); current = await uploadFile(current.id, attachment); setChat(current) }
      const shown = content || `Please read ${attachment?.name ?? 'this'} and prepare a case brief.`
      setMessages((m) => [...m, { role: 'user', content: shown }, { role: 'assistant', content: '' }])
      setText(''); setFile(null)
      let failed: AppError | null = null
      await sendMessage(current.id, shown, side, model || undefined, (e) => {
        if (e.type === 'status') setStatus(e.text)
        else if (e.type === 'delta') { setStatus(''); patchLast((l) => ({ ...l, content: l.content + e.text })) }
        else if (e.type === 'sources') patchLast((l) => ({ ...l, sources: e.items }))
        else if (e.type === 'checks') patchLast((l) => ({ ...l, checks: e.items }))
        else if (e.type === 'done') patchLast((l) => ({ ...l, model: e.model ?? model, incomplete: e.incomplete ?? null }))
        else if (e.type === 'error') failed = new AppError(e.code ?? 'CHAT_FAILED', e.message)
      })
      if (failed) throw failed
      setChat(await getChat(current.id)) // the saved side and messages
    } catch (e) {
      setError((e as Error).message)
      setMessages((m) => (m.length && m[m.length - 1].role === 'assistant' && !m[m.length - 1].content ? m.slice(0, -2) : m))
      if (content) setText(content)
    } finally { setBusy(false); setStatus('') }
  }, [busy, chat, model])

  const download = useCallback(async (format: 'pdf' | 'docx', index?: number) => {
    if (!chat) return
    setSaving(`${format}-${index ?? 'all'}`); setError(null)
    try { await downloadChat(chat.id, format, index) } catch (e) { setError((e as Error).message) } finally { setSaving(null) }
  }, [chat])

  const last = messages.length - 1
  const askSide = !busy && !chat?.side && last >= 1 && messages[last].role === 'assistant' && messages[last].content.length > 0
  /** 0 upload, 1 draft, 2 pick a side, 3 arguments. */
  const step = useMemo(() => {
    if (messages.length === 0) return file ? 0 : -1
    if (chat?.side) return 3
    return askSide ? 2 : 1
  }, [messages.length, file, chat?.side, askSide])

  return {
    chat, history, messages, text, file, busy, status, error, saving, models, model,
    askSide, step, canSend: !busy && (text.trim().length > 0 || !!file),
    setText, setFile, setModel, setError, attach, open, reset, send, download,
  }
}
