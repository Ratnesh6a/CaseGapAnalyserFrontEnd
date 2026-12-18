import { IS_MOCK, getToken } from './api'
import { problemError } from './errors'

const API = import.meta.env.VITE_API_URL as string | undefined

export type Court = 'DISTRICT' | 'HIGH_COURT' | 'SUPREME_COURT'

export const COURTS: { id: Court; label: string; by: 'cnr' | 'diary' }[] = [
  { id: 'DISTRICT', label: 'District Court (eCourts)', by: 'cnr' },
  { id: 'HIGH_COURT', label: 'High Court (eCourts)', by: 'cnr' },
  { id: 'SUPREME_COURT', label: 'Supreme Court of India', by: 'diary' },
]

export const courtLabel = (c: Court) => COURTS.find((x) => x.id === c)?.label ?? c

export interface CaseRef {
  court: Court
  cnr?: string | null
  diaryNo?: string | null
  diaryYear?: number | null
}

export interface HistoryEntry {
  hearingDate?: string | null
  businessDate?: string | null
  judge?: string | null
  purpose?: string | null
}

export interface OrderEntry {
  orderDate?: string | null
  title: string
  url?: string | null
}

export interface CourtStatus {
  title?: string | null
  caseNumber?: string | null
  status?: string | null
  courtName?: string | null
  nextHearing?: string | null
  lastHearing?: string | null
  details: Record<string, string>
  history: HistoryEntry[]
  orders: OrderEntry[]
  fetchedAt?: string | null
}

export interface TrackedCase {
  id: string
  ref: CaseRef
  label?: string | null
  status?: CourtStatus | null
  /** The date reminders use: the user's own date if set, else the court's. */
  nextHearing?: string | null
  manualNextHearing?: string | null
  hearingTime?: string | null
  changes: { kind: string; text: string }[]
  changesSeen: boolean
  reminder?: { hearingAt: string; firstSentAt?: string | null; secondSentAt?: string | null; acknowledgedAt?: string | null } | null
  createdAt: string
  refreshedAt?: string | null
}

export interface Captcha {
  lookupId: string
  /** data: URL of the court's own captcha picture. */
  captcha: string
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body) headers.set('Content-Type', 'application/json')
  const res = await fetch(`${API}${path}`, { ...init, headers })
  if (!res.ok) throw await problemError(res)
  return (res.status === 204 ? undefined : await res.json()) as T
}

export const trackerAvailable = !IS_MOCK

export const startLookup = (court: Court) =>
  call<Captcha>('/api/tracker/lookups', { method: 'POST', body: JSON.stringify({ court }) })

export const listCases = () => call<TrackedCase[]>('/api/tracker/cases')

export const addCase = (input: CaseRef & { lookupId: string; captcha: string; label?: string }) =>
  call<TrackedCase>('/api/tracker/cases', { method: 'POST', body: JSON.stringify(input) })

export const refreshCase = (id: string, lookupId: string, captcha: string) =>
  call<TrackedCase>(`/api/tracker/cases/${id}/refresh`, { method: 'POST', body: JSON.stringify({ lookupId, captcha }) })

export const editCase = (id: string, edit: { label: string | null; manualNextHearing: string | null; hearingTime: string | null }) =>
  call<TrackedCase>(`/api/tracker/cases/${id}`, { method: 'PUT', body: JSON.stringify(edit) })

export const markSeen = (id: string) => call<TrackedCase>(`/api/tracker/cases/${id}/seen`, { method: 'POST' })
export const acknowledge = (id: string) => call<TrackedCase>(`/api/tracker/cases/${id}/ack`, { method: 'POST' })
export const removeCase = (id: string) => call<void>(`/api/tracker/cases/${id}`, { method: 'DELETE' })
