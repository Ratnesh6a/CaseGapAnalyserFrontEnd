import { IS_MOCK, getToken } from './api'
import { problemError } from './errors'

const API = import.meta.env.VITE_API_URL as string | undefined

export type Side = 'ACCUSED' | 'PROSECUTION' | 'PLAINTIFF' | 'DEFENDANT'

export interface Source {
  title: string
  court?: string | null
  year?: number | null
  url?: string | null
  citation?: string | null
  /** The search words it was found with. */
  query?: string | null
  /** The matching text of the judgment: why it was picked. */
  passage?: string | null
}

/** A number or date of the answer that the uploaded document does not have. */
export interface Check {
  kind: 'date' | 'number' | 'category'
  /** As the answer wrote it. */
  said: string
  /** mismatch: the document has one a single digit or letter away (in `record`); missing: nowhere in it. */
  issue: 'mismatch' | 'missing'
  record: { text: string; page?: number | null }[]
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  sources?: Source[]
  checks?: Check[] | null
  /** The model stopped before the end, even after being asked to continue. */
  incomplete?: boolean | null
  /** Model that wrote this answer. */
  model?: string | null
}

export interface ModelOption {
  id: string
  label: string
  note: string
  /** Costs nothing on this server's plan. */
  free: boolean
  /** The strongest model on offer: the one to pick for a complex case. */
  bestForComplex: boolean
}

export interface ModelList {
  default: string
  complex: string
  models: ModelOption[]
}

export interface ChatFile {
  fileName: string
  contentType: string
  sizeBytes: number
}

export interface ChatView {
  id: string
  title: string
  state?: string | null
  side?: Side | null
  files: ChatFile[]
  messages: ChatMessage[]
}

export interface ChatSummary {
  id: string
  title: string
  side?: Side | null
  messages: number
  updatedAt: string
}

/** Events the backend relays from the AI service. */
export type StreamEvent =
  | { type: 'status'; text: string }
  | { type: 'delta'; text: string }
  | { type: 'sources'; items: Source[] }
  | { type: 'checks'; items: Check[] }
  | { type: 'done'; model?: string; incomplete?: boolean }
  | { type: 'error'; code?: string; message: string }

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const res = await fetch(`${API}${path}`, { ...init, headers })
  if (!res.ok) throw await problemError(res)
  return (await res.json()) as T
}

export const chatAvailable = !IS_MOCK

export const createChat = () => call<ChatView>('/api/chats', { method: 'POST', body: JSON.stringify({}) })
export const getModels = () => call<ModelList>('/api/chats/models')
export const listChats = () => call<ChatSummary[]>('/api/chats')
export const getChat = (id: string) => call<ChatView>(`/api/chats/${id}`)

export function uploadFile(id: string, file: File): Promise<ChatView> {
  const form = new FormData()
  form.append('file', file)
  return call<ChatView>(`/api/chats/${id}/files`, { method: 'POST', body: form })
}

/** Sends a message and reads the answer as it is written. Resolves when the stream ends. */
export async function sendMessage(
  id: string,
  content: string,
  side: Side | undefined,
  model: string | undefined,
  onEvent: (e: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API}/api/chats/${id}/messages`, {
    method: 'POST', headers, body: JSON.stringify({ content, side, model }), signal,
  })
  if (!res.ok || !res.body) throw await problemError(res)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let i: number
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, '')
      buf = buf.slice(i + 1)
      if (line.startsWith('data:')) onEvent(JSON.parse(line.slice(5).trim()) as StreamEvent)
    }
  }
}

/** Downloads one answer (messageIndex) or the whole chat as PDF or Word. */
export async function downloadChat(id: string, format: 'pdf' | 'docx', messageIndex?: number): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API}/api/chats/${id}/export`, {
    method: 'POST', headers, body: JSON.stringify({ messageIndex, format }),
  })
  if (!res.ok) throw await problemError(res)
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = `case-brief.${format}`
  a.click()
  URL.revokeObjectURL(url)
}
