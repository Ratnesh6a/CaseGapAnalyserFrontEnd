import type { CaseType, DocKind } from '../types/documents/types'
import type { AnalysisResult } from '../types/analysis/types'
import type { Precedent, SearchLog } from '../types/precedents/types'
import type { ActivityAction, AdminActivityRow, AdminLawyer, AdminOtp, AdminUserRow, AdminUserTrack, LawyerFilter } from '../types/admin/types'
import type { Evidence, IngredientStatus, ProvisionReview, ProvisionStatus } from '../types/provisions/types'
import type { Activity, RegisterInput, User } from '../types/user/types'
import type { LawyerCard, LawyerListing, LawyerProfileInput, PendingFeedback } from '../types/lawyers/types'
import { TIER_ORDER, classifyCourt, findState, tierLabel, type CourtTier } from './courts'

const API = import.meta.env.VITE_API_URL as string | undefined
export const IS_MOCK = !API

type Progress = (pct: number, stage: string) => void

export interface Session {
  token: string
  user: User
}

// ---------------------------------------------------------------- HTTP

let token: string | null = null
let onUnauthorized: () => void = () => {}

export function setToken(t: string | null) {
  token = t
}

export const getToken = () => token

export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

/** Calls the backend with the JWT; turns Spring's ProblemDetail into a readable Error. */
async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const res = await fetch(`${API}${path}`, { ...init, headers })
  if (res.status === 401 && token) onUnauthorized()
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`
    try {
      const body = await res.json()
      detail = body.detail ?? body.message ?? detail
    } catch {
      /* not JSON */
    }
    throw new Error(detail)
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

// ---------------------------------------------------------------- Auth & profile

export async function login(email: string, password: string): Promise<Session> {
  if (IS_MOCK) return mockLogin(email)
  const r = await http<{ token: string; user: User }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  return { token: r.token, user: r.user }
}

export async function register(input: RegisterInput): Promise<Session> {
  if (IS_MOCK) return mockRegister(input)
  const r = await http<{ token: string; user: User }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return { token: r.token, user: r.user }
}

/** Mock mode has no email, so the code is always this and the UI says so. */
export const MOCK_OTP = '123456'

/** Emails a 6-digit code. Signed out: to the given email (forgot password). Signed in: to your own (change password). */
export async function sendPasswordOtp(email?: string): Promise<void> {
  if (IS_MOCK) return
  if (email) await http('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
  else await http('/api/me/password/otp', { method: 'POST' })
}

export async function resetPassword(email: string, otp: string, newPassword: string): Promise<void> {
  if (IS_MOCK) return mockCheckOtp(otp)
  await http('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, otp, newPassword }) })
}

export async function changePassword(otp: string, newPassword: string): Promise<void> {
  if (IS_MOCK) {
    mockCheckOtp(otp)
    track('PASSWORD_CHANGED', 'Password changed with an email code')
    return
  }
  await http('/api/me/password', { method: 'POST', body: JSON.stringify({ otp, newPassword }) })
}

function mockCheckOtp(otp: string) {
  if (otp.trim() !== MOCK_OTP) throw new Error('Invalid or expired code')
}

export async function fetchMe(): Promise<User> {
  if (IS_MOCK) return mockUser()
  return http<User>('/api/me')
}

export interface LocationInput {
  country: string
  state: string
  city: string
  pincode: string
}

export async function updateLocation(loc: LocationInput): Promise<User> {
  if (IS_MOCK) return mockUpdateLocation(loc)
  return http<User>('/api/me', { method: 'PUT', body: JSON.stringify(loc) })
}

/** A member of the public becomes a lawyer. Returns a new session: the role is inside the token. */
export async function becomeLawyer(barCouncilId: string): Promise<Session> {
  if (IS_MOCK) return mockBecomeLawyer(barCouncilId)
  const r = await http<{ token: string; user: User }>('/api/me/become-lawyer', {
    method: 'POST',
    body: JSON.stringify({ barCouncilId: barCouncilId.trim() || null }),
  })
  return { token: r.token, user: r.user }
}

/** A lawyer goes back to a public account; their directory listing is taken down until re-verified. */
export async function becomePublic(): Promise<Session> {
  if (IS_MOCK) return mockBecomePublic()
  const r = await http<{ token: string; user: User }>('/api/me/become-public', { method: 'POST' })
  return { token: r.token, user: r.user }
}

// ---------------------------------------------------------------- Admin (real backend only)

export async function adminUsers(): Promise<AdminUserRow[]> {
  if (IS_MOCK) return mockAdminUsers()
  return http<AdminUserRow[]>('/api/admin/users?size=200')
}

export async function adminUserTrack(id: string): Promise<AdminUserTrack> {
  if (IS_MOCK) return mockAdminTrack(id)
  return http<AdminUserTrack>(`/api/admin/users/${id}`)
}

/** The user's pending password code and its expiry. Reading a live code is logged in that user's activity. */
export async function adminUserOtp(id: string): Promise<AdminOtp> {
  if (IS_MOCK) {
    const expiresAt = new Date(Date.now() + 9 * 60_000).toISOString()
    return { active: true, code: MOCK_OTP, sentAt: new Date().toISOString(), expiresAt, secondsLeft: 540, attemptsUsed: 0, maxAttempts: 5 }
  }
  return http<AdminOtp>(`/api/admin/users/${id}/password-otp`)
}

/** Everyone's history, newest first. before: the "at" of the last row you have, for the next page. */
function mockAction(a: Activity): ActivityAction {
  if (['REGISTERED', 'CASE_CREATED', 'DOCUMENT_UPLOADED', 'LAWYER_CONTACTED', 'LAWYER_FEEDBACK'].includes(a.type)) return 'ADD'
  if (['PROFILE_UPDATED', 'ROLE_CHANGED', 'PASSWORD_CHANGED'].includes(a.type)) return 'UPDATE'
  if (a.type === 'LAWYER_PROFILE_UPDATED') return a.summary.startsWith('Created') ? 'ADD' : 'UPDATE'
  return a.type.endsWith('_DELETED') ? 'DELETE' : 'OTHER'
}

export async function adminActivity(f: { userId?: string; type?: string; action?: string; before?: string }): Promise<AdminActivityRow[]> {
  if (IS_MOCK) {
    const me = mockUser()
    return mockActivities().filter((a) => !f.type || a.type === f.type).filter((a) => !f.action || mockAction(a) === f.action)
      .filter((a) => !f.before || a.at < f.before)
      .slice(0, 100).map((activity) => ({ activity, action: mockAction(activity), userName: me.name, userEmail: me.email }))
  }
  const q = new URLSearchParams()
  if (f.userId) q.set('userId', f.userId)
  if (f.type) q.set('type', f.type)
  if (f.action) q.set('action', f.action)
  if (f.before) q.set('before', f.before)
  q.set('size', '100')
  return http<AdminActivityRow[]>(`/api/admin/activity?${q}`)
}

/** Best effort: tells the server the session ended, so the history shows it. */
export async function reportLogout(): Promise<void> {
  if (IS_MOCK) { track('LOGGED_OUT', 'Signed out'); return }
  try { await http('/api/me/logout', { method: 'POST' }) } catch { /* the token may already be dead */ }
}

export async function adminLawyers(status: LawyerFilter): Promise<AdminLawyer[]> {
  if (IS_MOCK) return mockAdminLawyers().filter((l) => matchesFilter(l, status))
  return http<AdminLawyer[]>(`/api/admin/lawyers?status=${status}&size=200`)
}

export async function adminVerifyLawyer(id: string, verified: boolean): Promise<AdminLawyer> {
  if (IS_MOCK) return mockAdminChange(id, (l) => ({ ...l, verified }))
  return http<AdminLawyer>(`/api/admin/lawyers/${id}/verify`, { method: 'POST', body: JSON.stringify({ verified }) })
}

/** After the lawyer pays: extends their listing by this many months (1-24). */
export async function adminAddMonths(id: string, months: number, note: string): Promise<AdminLawyer> {
  if (IS_MOCK) return mockAdminAddMonths(id, months, note)
  return http<AdminLawyer>(`/api/admin/lawyers/${id}/subscription`, {
    method: 'POST', body: JSON.stringify({ months, note: note.trim() || null }),
  })
}

/** Adds a lawyer to the directory. verified: the admin has checked the enrollment number. */
export async function adminCreateLawyer(input: LawyerProfileInput, verified: boolean): Promise<AdminLawyer> {
  if (IS_MOCK) return mockAdminCreate(input, verified)
  return http<AdminLawyer>(`/api/admin/lawyers?verified=${verified}`, { method: 'POST', body: JSON.stringify(input) })
}

/** An admin's edit keeps the lawyer's verification (unlike a lawyer's own edit). */
export async function adminUpdateLawyer(id: string, input: LawyerProfileInput): Promise<AdminLawyer> {
  if (IS_MOCK) return mockAdminChange(id, (l) => ({ ...l, ...input, barCouncil: input.barCouncil || null }))
  return http<AdminLawyer>(`/api/admin/lawyers/${id}`, { method: 'PUT', body: JSON.stringify(input) })
}

/** Mock mode only: there is no server to promote an account, so this switches the mock account to admin and back. */
export async function mockSetAdmin(on: boolean): Promise<Session> {
  const u = mockUser()
  const PREV = 'cga.mock.prevRole'
  if (on && u.role !== 'ADMIN') localStorage.setItem(PREV, u.role)
  const role = on ? 'ADMIN' : ((localStorage.getItem(PREV) as User['role'] | null) ?? 'PUBLIC')
  const user: User = { ...u, role }
  saveMockUser(user)
  track('ROLE_CHANGED', on ? 'Mock: switched to admin' : `Mock: switched back to ${role.toLowerCase()}`, { to: role })
  return { token: 'mock-token', user }
}

// ---------------------------------------------------------------- Lawyers

/** Up to 5 lawyers: the user's PIN code first, then city, then state; best rated first in each. */
export async function suggestLawyers(caseId: string | undefined, caseType: CaseType): Promise<LawyerCard[]> {
  if (IS_MOCK) return mockSuggest(caseType)
  const q = new URLSearchParams(caseId ? { caseId } : { caseType })
  return http<LawyerCard[]>(`/api/lawyers/suggest?${q}`)
}

/** Records the call so the user can be asked later whether they connected. */
export async function contactLawyer(lawyerId: string, caseId: string | undefined): Promise<void> {
  if (IS_MOCK) return mockContact(lawyerId)
  await http(`/api/lawyers/${lawyerId}/contact`, { method: 'POST', body: JSON.stringify({ caseId: caseId ?? null }) })
}

export async function pendingFeedback(): Promise<PendingFeedback[]> {
  if (IS_MOCK) return mockPending()
  return http<PendingFeedback[]>('/api/lawyers/feedback/pending')
}

/** connected = false: no rating. connected = true: rating 1-5. */
export async function sendFeedback(contactId: string, connected: boolean, rating?: number): Promise<void> {
  if (IS_MOCK) return mockFeedback(contactId, connected, rating)
  await http(`/api/lawyers/contacts/${contactId}/feedback`, {
    method: 'POST', body: JSON.stringify({ connected, rating: rating ?? null }),
  })
}

/** "Ask me later": comes back in a day. */
export async function snoozeFeedback(contactId: string): Promise<void> {
  if (IS_MOCK) return mockSnooze(contactId)
  await http(`/api/lawyers/contacts/${contactId}/snooze`, { method: 'POST' })
}

/** The signed-in lawyer's own listing; null if they haven't made one. */
export async function fetchMyListing(): Promise<LawyerListing | null> {
  if (IS_MOCK) return JSON.parse(localStorage.getItem(MOCK_LISTING) ?? 'null') as LawyerListing | null
  return (await http<LawyerListing | undefined>('/api/lawyers/me')) ?? null
}

export async function saveMyListing(input: LawyerProfileInput): Promise<LawyerListing> {
  if (IS_MOCK) return mockSaveListing(input)
  return http<LawyerListing>('/api/lawyers/me', { method: 'PUT', body: JSON.stringify(input) })
}

export async function fetchActivity(limit = 100): Promise<Activity[]> {
  if (IS_MOCK) return mockActivities().slice(0, limit)
  return http<Activity[]>(`/api/me/activity?limit=${limit}`)
}

// ---------------------------------------------------------------- Analysis

/** caseState: whose High Court's judgments come right after the Supreme Court's. */
export async function analyze(
  files: Partial<Record<DocKind, File>>,
  texts: Texts,
  caseType: CaseType,
  caseState: string | null,
  onProgress: Progress,
): Promise<AnalysisResult> {
  return IS_MOCK
    ? analyzeMock(files, texts, caseType, caseState, onProgress)
    : analyzeRemote(files, texts, caseType, caseState, onProgress)
}

type Texts = Partial<Record<DocKind, string>>

/** The judgment's file name; without one, the first line the user typed. */
function caseTitle(files: Partial<Record<DocKind, File>>, texts: Texts, fallback: string): string {
  const typed = [texts.facts, texts.fir, texts.judgment, texts.civil].map((t) => t?.trim()).find(Boolean)
  return files.judgment?.name.replace(/\.[^.]+$/, '') ?? (typed?.split('\n')[0].slice(0, 80).trim() || fallback)
}

/** Files to send. Typed content goes as a .txt file of that document type, which is read like any upload. */
function uploads(files: Partial<Record<DocKind, File>>, texts: Texts): [DocKind, File][] {
  const list = Object.entries(files).filter((e): e is [DocKind, File] => !!e[1])
  for (const [kind, value] of Object.entries(texts) as [DocKind, string][]) {
    const text = value.trim()
    if (text) list.push([kind, new File([text], `typed-${kind}.txt`, { type: 'text/plain' })])
  }
  return list
}

/** Backend's CaseView, as far as the UI uses it. */
interface CaseView {
  id: string
  title: string
  caseType: CaseType
  state: string | null
  highCourt: string | null
  status: 'DRAFT' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  progress: number
  message: string | null
  stage: string | null
  error: string | null
  documents: { type: string; fileName: string }[]
  factsPresent: { fact: string; confidence: number; source: { label: string } | null }[]
  factsMissing: {
    id: string
    fact: string
    importance: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
    legalBasis: string | null
    source: { label: string } | null
  }[]
  judgments: {
    rank: number
    tier: CourtTier
    tierLabel: string
    ikanoonId: string | null
    title: string
    court: string
    year: number
    citation: string | null
    relevantGap: string | null
    keyQuote: string | null
    gapIds: string[]
    searchQuery: string | null
    source: { label: string; url: string | null }
  }[]
  searches: SearchLog[]
  provisions: {
    regime: 'BNS' | 'IPC' | null
    offenceDate: string | null
    regimeReason: string | null
    items: {
      id: string
      title: string
      citation: string
      status: ProvisionStatus
      citedAs: string | null
      citedIn: ViewFact[]
      ingredients: { text: string; status: IngredientStatus; evidence: ViewFact[] }[]
      note: string | null
    }[]
  } | null
}

type ViewFact = { fact: string; source: { label: string } | null }

const toEvidence = (f: ViewFact): Evidence => ({ text: f.fact, source: f.source?.label ?? 'Source not recorded' })

async function analyzeRemote(
  files: Partial<Record<DocKind, File>>,
  texts: Texts,
  caseType: CaseType,
  caseState: string | null,
  onProgress: Progress,
): Promise<AnalysisResult> {
  const title = caseTitle(files, texts, 'Untitled matter')
  onProgress(2, 'Creating case')
  // Without a state the backend falls back to the user's profile state.
  const created = await http<CaseView>('/api/cases', {
    method: 'POST',
    body: JSON.stringify({ title, caseType, state: caseState || undefined }),
  })

  const entries = uploads(files, texts)
  for (let i = 0; i < entries.length; i++) {
    const [kind, file] = entries[i]
    onProgress(5 + Math.round((i / entries.length) * 10), `Uploading ${file.name}`)
    const form = new FormData()
    form.append('type', kind)
    form.append('file', file)
    await http<CaseView>(`/api/cases/${created.id}/documents`, { method: 'POST', body: form })
  }

  onProgress(15, 'Queued for analysis')
  await http<CaseView>(`/api/cases/${created.id}/analyze`, { method: 'POST' })

  // Long judgments are processed asynchronously.
  for (;;) {
    await new Promise((r) => setTimeout(r, 2000))
    const s = await http<CaseView>(`/api/cases/${created.id}`)
    onProgress(Math.max(15, s.progress ?? 0), s.message ?? s.stage ?? 'Processing')
    if (s.status === 'FAILED') throw new Error(s.error ?? 'Analysis failed')
    if (s.status === 'COMPLETED') break
  }
  return fromCaseView(await http<CaseView>(`/api/cases/${created.id}/result`))
}

const SEVERITY = { CRITICAL: 'high', HIGH: 'high', MEDIUM: 'medium', LOW: 'low' } as const

function fromCaseView(c: CaseView): AnalysisResult {
  return {
    caseId: c.id,
    caseTitle: c.title,
    caseType: c.caseType ?? 'CRIMINAL',
    state: c.state,
    highCourt: c.highCourt,
    documents: c.documents,
    onRecord: c.factsPresent.map((f, i) => ({
      id: `r${i}`,
      text: f.fact,
      source: f.source?.label ?? 'Source not recorded',
      confidence: f.confidence,
    })),
    gaps: c.factsMissing.map((g, i) => ({
      id: g.id ?? `g${i}`,
      text: g.fact,
      source: g.source?.label ?? 'Source not recorded',
      severity: SEVERITY[g.importance] ?? 'medium',
      why: g.legalBasis ?? '',
    })),
    precedents: c.judgments.map((j, i) => ({
      id: j.ikanoonId ?? `j${i}`,
      title: j.title,
      court: j.court,
      year: j.year,
      citation: j.citation ?? '',
      relevance: j.keyQuote ?? j.relevantGap ?? '',
      url: j.source.url ?? '',
      gapIds: j.gapIds ?? [],
      tier: j.tier,
      tierLabel: j.tierLabel,
      source: j.source.label,
      searchQuery: j.searchQuery ?? undefined,
    })),
    searches: c.searches ?? [],
    provisions: c.provisions
      ? {
          regime: c.provisions.regime,
          offenceDate: c.provisions.offenceDate,
          regimeReason: c.provisions.regimeReason,
          items: c.provisions.items.map((p) => ({
            id: p.id,
            title: p.title,
            citation: p.citation,
            status: p.status,
            citedAs: p.citedAs,
            citedIn: (p.citedIn ?? []).map(toEvidence),
            ingredients: (p.ingredients ?? []).map((i) => ({ text: i.text, status: i.status, evidence: (i.evidence ?? []).map(toEvidence) })),
            note: p.note,
          })),
        }
      : null,
  }
}

/** Supreme Court first, then the user's High Court, then the rest; keeps the incoming order inside a tier. */
export function orderPrecedents(list: Precedent[]): Precedent[] {
  return [...list].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier))
}

// ---------------------------------------------------------------- Mock (no VITE_API_URL)

const MOCK_USER = 'cga.mock.user'
const MOCK_ACTIVITY = 'cga.mock.activity'

function mockUser(): User {
  const raw = localStorage.getItem(MOCK_USER)
  if (raw) return JSON.parse(raw) as User
  throw new Error('Not signed in')
}

function saveMockUser(u: User) {
  localStorage.setItem(MOCK_USER, JSON.stringify(u))
}

function mockActivities(): Activity[] {
  return JSON.parse(localStorage.getItem(MOCK_ACTIVITY) ?? '[]') as Activity[]
}

function track(type: string, summary: string, details: Record<string, unknown> | null = null, caseId: string | null = null) {
  const list = mockActivities()
  list.unshift({
    id: crypto.randomUUID(), type, caseId, summary, details,
    ip: '127.0.0.1 (mock)', userAgent: navigator.userAgent, at: new Date().toISOString(),
  })
  localStorage.setItem(MOCK_ACTIVITY, JSON.stringify(list.slice(0, 500)))
}

async function mockRegister(input: RegisterInput): Promise<Session> {
  const now = new Date().toISOString()
  const user: User = {
    id: 'mock-user', email: input.email.toLowerCase(), name: input.name, role: input.accountType, plan: 'TRIAL',
    country: input.country, state: input.state, highCourt: findState(input.state)?.highCourt ?? null,
    city: input.city || null, pincode: input.pincode || null,
    createdAt: now, lastLoginAt: now,
  }
  saveMockUser(user)
  track('REGISTERED', `Registered as ${input.accountType.toLowerCase()} from ${input.state}, ${input.country}`,
    { accountType: input.accountType, country: input.country, state: input.state, city: input.city, pincode: input.pincode })
  return { token: 'mock-token', user }
}

async function mockLogin(email: string): Promise<Session> {
  const raw = localStorage.getItem(MOCK_USER)
  if (!raw) throw new Error('No mock account yet. Register first.')
  const user = { ...(JSON.parse(raw) as User), lastLoginAt: new Date().toISOString() }
  if (user.email !== email.trim().toLowerCase()) throw new Error('Invalid email or password')
  saveMockUser(user)
  track('LOGGED_IN', 'Logged in')
  return { token: 'mock-token', user }
}

async function mockBecomeLawyer(barCouncilId: string): Promise<Session> {
  const before = mockUser()
  if (before.role === 'LAWYER') throw new Error('Already a lawyer account')
  if (before.role !== 'PUBLIC') throw new Error('This account type cannot be changed here')
  const user: User = { ...before, role: 'LAWYER' }
  saveMockUser(user)
  track('ROLE_CHANGED', 'Changed account from public to lawyer', { from: 'PUBLIC', to: 'LAWYER', barCouncilId: barCouncilId || null })
  return { token: 'mock-token', user }
}

async function mockBecomePublic(): Promise<Session> {
  const before = mockUser()
  if (before.role === 'PUBLIC') throw new Error('Already a public account')
  if (before.role !== 'LAWYER') throw new Error('This account type cannot be changed here')
  const user: User = { ...before, role: 'PUBLIC' }
  saveMockUser(user)
  track('ROLE_CHANGED', 'Changed account from lawyer to public', { from: 'LAWYER', to: 'PUBLIC' })
  return { token: 'mock-token', user }
}

async function mockUpdateLocation({ country, state, city, pincode }: LocationInput): Promise<User> {
  const before = mockUser()
  const user = {
    ...before, country, state, highCourt: findState(state)?.highCourt ?? null, city: city || null, pincode: pincode || null,
  }
  saveMockUser(user)
  track('PROFILE_UPDATED', `Location changed to ${[city, state, country].filter(Boolean).join(', ')}`, {
    fromCountry: before.country, fromState: before.state, fromCity: before.city, fromPincode: before.pincode,
    toCountry: country, toState: state, toCity: city, toPincode: pincode,
  })
  return user
}

// Mock lawyers are placeholders around the user's own PIN code and city, clearly marked [Mock].
const MOCK_CONTACTS = 'cga.mock.contacts'
const MOCK_LISTING = 'cga.mock.listing'
/** Real service: 1 hour. Mock: 15 seconds, so the question can be tried right away. */
const MOCK_ASK_AFTER_MS = 15_000

interface MockContact { contactId: string; lawyerId: string; lawyerName: string; lawyerCity: string; at: number; remindAfter: number; done: boolean }

function mockContacts(): MockContact[] {
  return JSON.parse(localStorage.getItem(MOCK_CONTACTS) ?? '[]') as MockContact[]
}

function saveMockContacts(list: MockContact[]) {
  localStorage.setItem(MOCK_CONTACTS, JSON.stringify(list))
}

function mockLawyers(caseType: CaseType): LawyerCard[] {
  const u = mockUser()
  const city = u.city ?? 'Your city'
  const pin = u.pincode ?? '000000'
  const make = (n: number, match: LawyerCard['match'], rating: number | null, count: number, exp: number, hc: number, sc: number): LawyerCard => ({
    id: `mock-lawyer-${n}`, name: `[Mock] Advocate ${String.fromCharCode(64 + n)}`, address: `${n} Court Road, near District Court`,
    city, state: u.state ?? '', pincode: match === 'PINCODE' ? pin : '000000', practiceAreas: [caseType],
    experienceYears: exp, highCourtCases: hc, supremeCourtCases: sc, rating, ratingCount: count,
    phone: `+91900000000${n}`, match,
  })
  return [make(1, 'PINCODE', 4.6, 23, 14, 120, 6), make(2, 'PINCODE', null, 0, 4, 15, 0),
    make(3, 'CITY', 4.8, 41, 22, 300, 25), make(4, 'CITY', 4.1, 9, 9, 60, 2), make(5, 'CITY', 3.9, 5, 6, 30, 0)]
}

async function mockSuggest(caseType: CaseType): Promise<LawyerCard[]> {
  const u = mockUser()
  if (!u.pincode && !u.city) throw new Error('Add your PIN code or city to your profile to get lawyer suggestions')
  const list = mockLawyers(caseType)
  track('LAWYERS_SUGGESTED', `Asked for lawyer suggestions: ${list.length} shown`, { caseType, pincode: u.pincode, city: u.city })
  return list
}

async function mockContact(lawyerId: string): Promise<void> {
  const l = mockLawyers('CRIMINAL').find((x) => x.id === lawyerId)
  const list = mockContacts().filter((c) => !(c.lawyerId === lawyerId && !c.done))
  const now = Date.now()
  list.push({ contactId: crypto.randomUUID(), lawyerId, lawyerName: l?.name ?? 'Lawyer', lawyerCity: l?.city ?? '', at: now, remindAfter: now + MOCK_ASK_AFTER_MS, done: false })
  saveMockContacts(list)
  track('LAWYER_CONTACTED', `Called ${l?.name ?? 'lawyer'}`, { lawyerId })
}

async function mockPending(): Promise<PendingFeedback[]> {
  return mockContacts().filter((c) => !c.done && c.remindAfter <= Date.now()).map((c) => ({
    contactId: c.contactId, lawyerId: c.lawyerId, lawyerName: c.lawyerName, lawyerCity: c.lawyerCity,
    contactedAt: new Date(c.at).toISOString(),
  }))
}

async function mockFeedback(contactId: string, connected: boolean, rating?: number): Promise<void> {
  const list = mockContacts()
  const c = list.find((x) => x.contactId === contactId)
  if (!c || c.done) throw new Error('This call was already answered')
  c.done = true
  saveMockContacts(list)
  track('LAWYER_FEEDBACK', connected ? `Rated ${c.lawyerName} ${rating}/5` : `Did not connect with ${c.lawyerName}`, { lawyerId: c.lawyerId, connected, rating })
}

async function mockSnooze(contactId: string): Promise<void> {
  saveMockContacts(mockContacts().map((c) => (c.contactId === contactId ? { ...c, remindAfter: Date.now() + 86_400_000 } : c)))
}

async function mockSaveListing(input: LawyerProfileInput): Promise<LawyerListing> {
  const before = JSON.parse(localStorage.getItem(MOCK_LISTING) ?? 'null') as LawyerListing | null
  const listing: LawyerListing = {
    ...input, id: before?.id ?? 'mock-listing', verified: false, status: 'PENDING_VERIFICATION',
    listedUntil: before?.listedUntil ?? null, rating: before?.rating ?? null, ratingCount: before?.ratingCount ?? 0,
  }
  localStorage.setItem(MOCK_LISTING, JSON.stringify(listing))
  mockAdminUpsertOwn(listing)
  track('LAWYER_PROFILE_UPDATED', before ? 'Updated directory listing' : 'Created directory listing')
  return listing
}

// ---- Mock admin: the same screens as the real admin, over localStorage. Clearly marked [Mock] sample data.

const MOCK_ADMIN_LAWYERS = 'cga.mock.adminLawyers'
const MOCK_OWN_USER_ID = 'mock-user'
const CLAIMS = ['name', 'phone', 'address', 'city', 'state', 'pincode', 'practiceAreas', 'enrollmentNo', 'barCouncil',
  'experienceYears', 'highCourtCases', 'supremeCourtCases'] as const

function lawyerStatus(l: Pick<AdminLawyer, 'verified' | 'listedUntil'>): AdminLawyer['status'] {
  if (!l.verified) return 'PENDING_VERIFICATION'
  return l.listedUntil && new Date(l.listedUntil).getTime() > Date.now() ? 'LISTED' : 'NOT_PAID'
}

function matchesFilter(l: AdminLawyer, f: LawyerFilter): boolean {
  return f === 'ALL' || (f === 'PENDING' && l.status === 'PENDING_VERIFICATION') ||
    (f === 'LISTED' && l.status === 'LISTED') || (f === 'UNPAID' && l.status === 'NOT_PAID')
}

function seedLawyer(n: number, name: string, city: string, verified: boolean, listedDays: number | null): AdminLawyer {
  const now = new Date().toISOString()
  const listedUntil = listedDays === null ? null : new Date(Date.now() + listedDays * 86_400_000).toISOString()
  return {
    id: `mock-adm-${n}`, userId: null, name, phone: `+91900000010${n}`, address: `${n} Court Road`, city, state: 'Delhi',
    pincode: '110001', practiceAreas: ['CRIMINAL'], enrollmentNo: `D/${100 + n}/2012`, barCouncil: 'Bar Council of Delhi',
    experienceYears: 8 + n, highCourtCases: 40 * n, supremeCourtCases: n, verified, listedUntil, rating: null, ratingCount: 0,
    status: lawyerStatus({ verified, listedUntil }), subscriptions: [], addedBy: 'ADMIN', createdAt: now, updatedAt: now,
  }
}

function mockAdminLawyers(): AdminLawyer[] {
  const raw = localStorage.getItem(MOCK_ADMIN_LAWYERS)
  if (raw) return (JSON.parse(raw) as AdminLawyer[]).map((l) => ({ ...l, status: lawyerStatus(l) }))
  const seeded = [
    seedLawyer(1, '[Mock] Advocate P', 'New Delhi', false, null),
    seedLawyer(2, '[Mock] Advocate Q', 'New Delhi', true, 20),
    seedLawyer(3, '[Mock] Advocate R', 'Gurugram', true, null),
  ]
  saveMockAdminLawyers(seeded)
  return seeded
}

function saveMockAdminLawyers(list: AdminLawyer[]) {
  localStorage.setItem(MOCK_ADMIN_LAWYERS, JSON.stringify(list))
}

/** The mock lawyer's own listing mirrors their entry in the admin list, so verifying one shows in the other. */
function syncOwnListing(a: AdminLawyer) {
  if (a.userId !== MOCK_OWN_USER_ID) return
  const own = JSON.parse(localStorage.getItem(MOCK_LISTING) ?? 'null') as LawyerListing | null
  if (!own) return
  localStorage.setItem(MOCK_LISTING, JSON.stringify({
    ...own, verified: a.verified, status: a.status, listedUntil: a.listedUntil,
  }))
}

function mockAdminUpsertOwn(own: LawyerListing) {
  const list = mockAdminLawyers()
  const i = list.findIndex((l) => l.userId === MOCK_OWN_USER_ID)
  const now = new Date().toISOString()
  const fields = {
    name: own.name, phone: own.phone, address: own.address, city: own.city, state: own.state, pincode: own.pincode,
    practiceAreas: own.practiceAreas, enrollmentNo: own.enrollmentNo, barCouncil: own.barCouncil || null,
    experienceYears: own.experienceYears, highCourtCases: own.highCourtCases, supremeCourtCases: own.supremeCourtCases,
  }
  if (i < 0) {
    list.unshift({
      id: own.id, userId: MOCK_OWN_USER_ID, ...fields, verified: false, status: 'PENDING_VERIFICATION', listedUntil: null,
      rating: null, ratingCount: 0, subscriptions: [], addedBy: 'SELF', createdAt: now, updatedAt: now,
    })
  } else {
    // Same rule as the real service: changing what they claim sends it back for verification.
    const old = list[i]
    const same = CLAIMS.every((k) => JSON.stringify(old[k]) === JSON.stringify(fields[k]))
    const verified = old.verified && same
    list[i] = { ...old, ...fields, verified, status: lawyerStatus({ verified, listedUntil: old.listedUntil }), updatedAt: now }
  }
  saveMockAdminLawyers(list)
  const mine = list.find((l) => l.userId === MOCK_OWN_USER_ID)!
  syncOwnListing(mine)
}

async function mockAdminChange(id: string, fn: (l: AdminLawyer) => AdminLawyer): Promise<AdminLawyer> {
  const list = mockAdminLawyers()
  const i = list.findIndex((l) => l.id === id)
  if (i < 0) throw new Error('Lawyer not found')
  const changed = fn(list[i])
  list[i] = { ...changed, status: lawyerStatus(changed), updatedAt: new Date().toISOString() }
  saveMockAdminLawyers(list)
  syncOwnListing(list[i])
  return list[i]
}

async function mockAdminAddMonths(id: string, months: number, note: string): Promise<AdminLawyer> {
  if (months < 1 || months > 24) throw new Error('Months must be 1 to 24')
  return mockAdminChange(id, (l) => {
    const now = new Date()
    const running = l.listedUntil && new Date(l.listedUntil) > now ? new Date(l.listedUntil) : now
    const until = new Date(running)
    until.setMonth(until.getMonth() + months)
    return {
      ...l, listedUntil: until.toISOString(),
      subscriptions: [...l.subscriptions, { months, from: running.toISOString(), until: until.toISOString(), note: note.trim() || null, at: now.toISOString() }],
    }
  })
}

async function mockAdminCreate(input: LawyerProfileInput, verified: boolean): Promise<AdminLawyer> {
  const now = new Date().toISOString()
  const lawyer: AdminLawyer = {
    id: `mock-adm-${crypto.randomUUID()}`, userId: null, ...input, barCouncil: input.barCouncil || null, verified,
    listedUntil: null, status: lawyerStatus({ verified, listedUntil: null }), rating: null, ratingCount: 0,
    subscriptions: [], addedBy: 'ADMIN', createdAt: now, updatedAt: now,
  }
  saveMockAdminLawyers([lawyer, ...mockAdminLawyers()])
  return lawyer
}

const MOCK_SAMPLE_USERS: User[] = [
  { id: 'mock-u1', email: 'sample.public@example.com', name: '[Mock] Sample Public User', role: 'PUBLIC', plan: 'TRIAL',
    country: 'India', state: 'Bihar', highCourt: 'Patna High Court', city: 'Patna', pincode: '800001',
    createdAt: '2026-11-20T09:00:00Z', lastLoginAt: '2026-12-01T10:00:00Z' },
  { id: 'mock-u2', email: 'sample.lawyer@example.com', name: '[Mock] Sample Lawyer', role: 'LAWYER', plan: 'TRIAL',
    country: 'India', state: 'Delhi', highCourt: 'Delhi High Court', city: 'New Delhi', pincode: '110001',
    createdAt: '2026-11-22T09:00:00Z', lastLoginAt: '2026-12-03T10:00:00Z' },
]

async function mockAdminUsers(): Promise<AdminUserRow[]> {
  return [mockUser(), ...MOCK_SAMPLE_USERS].map((u) => ({
    id: u.id, email: u.email, name: u.name, role: u.role, plan: u.plan, country: u.country, state: u.state,
    createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, usedQuota: 0,
  }))
}

async function mockAdminTrack(id: string): Promise<AdminUserTrack> {
  const me = mockUser()
  const user = id === me.id ? me : MOCK_SAMPLE_USERS.find((u) => u.id === id)
  if (!user) throw new Error('User not found')
  // Mock cases are not stored, only their activity; sample users have none.
  return { user, cases: [], activity: (id === me.id ? mockActivities() : []).map((activity) => ({ activity, action: mockAction(activity) })) }
}

const STAGES = [
  'Extracting text from documents',
  'Chunking & embedding judgment',
  'Matching facts to sections and provisions',
  'Cross-checking facts against judgment',
  'Searching Supreme Court judgments for precedents',
  'Compiling gap report',
]

// The sample findings below are a criminal matter for both case types; only the real service tailors them.
async function analyzeMock(
  files: Partial<Record<DocKind, File>>,
  texts: Texts,
  caseType: CaseType,
  caseState: string | null,
  onProgress: Progress,
): Promise<AnalysisResult> {
  const name = caseTitle(files, texts, 'Sample Matter')
  const caseId = crypto.randomUUID()
  const state = caseState
  track('CASE_CREATED', `Created ${caseType.toLowerCase()} case "${name}"`, { title: name, caseType, state }, caseId)
  for (const [kind, f] of uploads(files, texts)) {
    track('DOCUMENT_UPLOADED', `Uploaded ${kind.toUpperCase()}: ${f.name}`, { documentType: kind, fileName: f.name, sizeBytes: f.size }, caseId)
  }
  track('ANALYSIS_STARTED', `Started analysis of "${name}"`, null, caseId)

  for (let i = 0; i < STAGES.length; i++) {
    onProgress(Math.round((i / STAGES.length) * 100), STAGES[i])
    await new Promise((r) => setTimeout(r, 700))
  }
  onProgress(100, 'Done')

  const fileOf = (k: DocKind) => files[k]?.name
  const src = (label: string, k: DocKind, where: string) => [label, fileOf(k), where].filter(Boolean).join(' · ')
  const hc = findState(state)?.highCourt ?? null
  const otherHc = hc === 'Delhi High Court' ? 'Bombay High Court' : 'Delhi High Court'
  const hcFilter = hc?.toLowerCase().replace(/ high court|high court of /g, '').trim() ?? null

  const searches: SearchLog[] = [
    { query: 'delay in lodging FIR unexplained credibility', source: 'Supreme Court Judgments', gapId: 'g1', courtFilter: 'supremecourt', resultCount: 14 },
    { query: 'prior enmity false implication motive', source: 'Supreme Court Judgments', gapId: 'g2', courtFilter: 'supremecourt', resultCount: 9 },
    { query: 'non-examination of material witness adverse inference', source: 'Supreme Court Judgments', gapId: 'g3', courtFilter: 'supremecourt', resultCount: 11 },
    ...(hc ? [{ query: 'delay in lodging FIR unexplained', source: 'Supreme Court Judgments', gapId: 'g1', courtFilter: hcFilter, resultCount: 6 }] : []),
    { query: 'delay in lodging FIR unexplained', source: 'Supreme Court Judgments', gapId: 'g1', courtFilter: null, resultCount: 37 },
    { query: 'section 325 IPC nature of injury grievous fracture', source: 'Supreme Court Judgments', gapId: 's1', courtFilter: 'supremecourt', resultCount: 12 },
  ]

  const raw: Omit<Precedent, 'tier' | 'tierLabel'>[] = [
    { id: 'p1', title: 'Ravinder Kumar v. State of Punjab', court: 'Supreme Court of India', year: 2001, citation: '(2001) 7 SCC 690', relevance: 'Delay in FIR must be explained; unexplained delay may be fatal when coupled with embellishment.', url: 'https://www.sci.gov.in/', gapIds: ['g1'], source: 'Supreme Court Judgments', searchQuery: searches[0].query },
    { id: 'p2', title: 'Dharnidhar v. State of U.P.', court: 'Supreme Court of India', year: 2010, citation: '(2010) 7 SCC 759', relevance: 'Enmity is a double-edged sword; prior disputes must be weighed on both motive and false implication.', url: 'https://www.sci.gov.in/', gapIds: ['g2'], source: 'Supreme Court Judgments', searchQuery: searches[1].query },
    { id: 'p3', title: 'Takhaji Hiraji v. Thakore Kubersing', court: 'Supreme Court of India', year: 2001, citation: '(2001) 6 SCC 145', relevance: 'Non-examination of a material witness — when an adverse inference is warranted.', url: 'https://www.sci.gov.in/', gapIds: ['g3'], source: 'Supreme Court Judgments', searchQuery: searches[2].query },
    ...(hc ? [{ id: 'p4', title: `[Mock] Sample ${hc} precedent`, court: hc, year: 2018, citation: 'Mock data, not a real citation', relevance: 'Placeholder showing where your state High Court’s judgments appear.', url: 'https://www.sci.gov.in/', gapIds: ['g1'], source: 'Supreme Court Judgments', searchQuery: searches[3].query }] : []),
    { id: 'p5', title: `[Mock] Sample ${otherHc} precedent`, court: otherHc, year: 2015, citation: 'Mock data, not a real citation', relevance: 'Placeholder showing where other states’ High Court judgments appear.', url: 'https://www.sci.gov.in/', gapIds: ['g1'], source: 'Supreme Court Judgments', searchQuery: searches[searches.length - 2].query },
    { id: 'p6', title: '[Mock] Sample tribunal order', court: 'National Green Tribunal', year: 2019, citation: 'Mock data, not a real citation', relevance: 'Placeholder showing where tribunal and lower-court orders appear.', url: 'https://www.sci.gov.in/', gapIds: ['g2'], source: 'Supreme Court Judgments', searchQuery: searches[searches.length - 2].query },
    { id: 'p7', title: '[Mock] Sample precedent on grievous hurt', court: 'Supreme Court of India', year: 2021, citation: 'Mock data, not a real citation', relevance: 'Placeholder showing where judgments found for a section appear.', url: 'https://www.sci.gov.in/', gapIds: ['s1'], source: 'Supreme Court Judgments', searchQuery: searches[searches.length - 1].query },
  ]
  const precedents = orderPrecedents(raw.map((p) => {
    const tier = classifyCourt(p.court, state)
    return { ...p, tier, tierLabel: tierLabel(tier, state) }
  }))

  track('ANALYSIS_COMPLETED', `Analysis finished: 3 gaps, ${precedents.length} judgments`, {
    searchQueries: [...new Set(searches.map((s) => s.query))],
  }, caseId)
  track('RESULT_VIEWED', `Viewed result of "${name}"`, null, caseId)

  return {
    caseTitle: name,
    caseType,
    state,
    highCourt: hc,
    documents: uploads(files, texts).map(([k, f]) => ({ type: k.toUpperCase(), fileName: f.name })),
    onRecord: [
      { id: 'r1', text: 'Complainant lodged FIR on 14 March 2019, two days after the alleged incident.', source: src('FIR', 'fir', 'p.1'), confidence: 0.97 },
      { id: 'r2', text: 'Medical examination recorded injuries consistent with a blunt object.', source: src('JUDGMENT', 'judgment', 'para 22'), confidence: 0.93 },
      { id: 'r3', text: 'Sale deed dated 2 Jan 2017 establishes the accused’s title to Plot 14.', source: src('CIVIL_ORDER', 'civil', 'Ex. C-3'), confidence: 0.9 },
    ],
    gaps: [
      { id: 'g1', text: 'Delay of two days in lodging the FIR was never explained or examined.', source: src('FIR', 'fir', 'p.1'), confidence: 0.88, severity: 'high', why: 'Unexplained delay goes to credibility; the judgment relies on the FIR without addressing it.' },
      { id: 'g2', text: 'Additional Facts state a prior boundary dispute (civil suit 112/2016) between the parties.', source: src('ADDITIONAL', 'facts', 'item 4'), confidence: 0.81, severity: 'high', why: 'Establishes a motive for false implication that the judgment does not consider.' },
      { id: 'g3', text: 'Independent eyewitness named in the FIR was not examined.', source: src('FIR', 'fir', 'p.2'), confidence: 0.74, severity: 'medium', why: 'Adverse inference may arise from withholding a material witness.' },
    ],
    precedents,
    searches,
    provisions: mockProvisions(src),
  }
}

function mockProvisions(src: (label: string, k: DocKind, where: string) => string): ProvisionReview {
  const fir = (where: string, text: string) => ({ text, source: src('FIR', 'fir', where) })
  const jdg = (where: string, text: string) => ({ text, source: src('JUDGMENT', 'judgment', where) })
  return {
    regime: 'IPC',
    offenceDate: '2019-03-12',
    regimeReason: 'Offence date 2019-03-12 is before 1 July 2024, so IPC applies.',
    items: [
      {
        id: 's1', title: 'Voluntarily causing grievous hurt', citation: 'Section 325 IPC (now BNS 117(2))', status: 'APPLIED_NOT_MADE_OUT',
        citedAs: 'u/s 325 IPC', citedIn: [fir('p.1', 'FIR registered under Sections 325 and 323 IPC.'), jdg('para 30', 'Accused convicted under Section 325 IPC.')],
        ingredients: [
          { text: 'The victim suffered hurt of a kind the law lists as grievous', status: 'NOT_DISCUSSED', evidence: [jdg('para 22', 'Medical examination recorded injuries consistent with a blunt object.')] },
          { text: 'The accused caused it', status: 'SUPPORTED', evidence: [fir('p.2', 'Complainant states the accused struck him with a lathi.')] },
          { text: 'The accused intended to cause grievous hurt, or knew it was likely', status: 'NO_EVIDENCE', evidence: [] },
        ],
        note: 'The medical record never says the injury was grievous (no fracture or 20-day disability), and the judgment does not discuss it.',
      },
      {
        id: 's2', title: 'Criminal intimidation', citation: 'Section 506 IPC (now BNS 351(2))', status: 'NOT_APPLIED', citedAs: null, citedIn: [],
        ingredients: [
          { text: 'The accused threatened the victim with injury to person, reputation or property', status: 'SUPPORTED', evidence: [fir('p.2', 'Accused threatened to kill the complainant if he went to the police.')] },
          { text: 'The accused intended to cause alarm', status: 'SUPPORTED', evidence: [fir('p.2', 'Accused threatened to kill the complainant if he went to the police.')] },
        ],
        note: 'The FIR records a threat to kill, but Section 506 was never invoked.',
      },
      {
        id: 's3', title: 'Voluntarily causing hurt', citation: 'Section 323 IPC (now BNS 115(2))', status: 'APPLIED', citedAs: 'u/s 323 IPC',
        citedIn: [fir('p.1', 'FIR registered under Sections 325 and 323 IPC.')],
        ingredients: [
          { text: 'The victim suffered bodily pain, disease or infirmity', status: 'SUPPORTED', evidence: [jdg('para 22', 'Medical examination recorded injuries consistent with a blunt object.')] },
          { text: 'The accused caused it', status: 'SUPPORTED', evidence: [fir('p.2', 'Complainant states the accused struck him with a lathi.')] },
          { text: 'The accused intended to cause hurt, or knew it was likely', status: 'SUPPORTED', evidence: [fir('p.2', 'Complainant states the accused struck him with a lathi.')] },
        ],
        note: null,
      },
    ],
  }
}
