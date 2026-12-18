import { create } from 'zustand'
import type { CaseType, DocKind, DocSpec } from './types/documents/types'
import type { AnalysisResult, Phase } from './types/analysis/types'
import type { RegisterInput, User } from './types/user/types'
import * as api from './lib/api'

/** Upload slots for a case type, in display order. Must match the backend's CaseType.required. */
export function docSpecs(caseType: CaseType): DocSpec[] {
  if (caseType === 'CIVIL') {
    return [
      { kind: 'judgment', label: 'Court Judgment / Decree', hint: 'Up to 600 pages', required: true, maxPages: 600 },
      { kind: 'civil', label: 'Pleadings & Record', hint: 'Plaint, written statement, issues, evidence, exhibits', required: true },
      { kind: 'fir', label: 'Connected FIR', hint: 'Only if there is a related criminal complaint', required: false },
      { kind: 'facts', label: 'Additional Facts', hint: 'Facts not on the record', required: false },
    ]
  }
  return [
    { kind: 'fir', label: 'FIR', hint: 'First Information Report', required: true },
    { kind: 'judgment', label: 'Court Judgment', hint: 'Up to 600 pages', required: true, maxPages: 600 },
    { kind: 'civil', label: 'Civil Documents', hint: 'Deeds, notices, pleadings', required: false },
    { kind: 'facts', label: 'Additional Facts', hint: 'Facts not on the record', required: false },
  ]
}

type View = 'chat' | 'analyze' | 'hearings' | 'account' | 'admin'

interface State {
  token: string | null
  user: User | null
  view: View
  files: Partial<Record<DocKind, File>>
  /** Document content typed or pasted instead of uploading a file. */
  texts: Partial<Record<DocKind, string>>
  /** Slots switched to typing; for these the text is sent and any chosen file is not. */
  typing: Partial<Record<DocKind, boolean>>
  caseType: CaseType
  /** State whose High Court ranks right after the Supreme Court for this case; '' = profile state. */
  caseState: string
  phase: Phase
  progress: number
  stage: string
  error: string | null
  result: AnalysisResult | null
  activeGap: string | null
  login: (email: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  becomeLawyer: (barCouncilId: string) => Promise<void>
  becomePublic: () => Promise<void>
  /** Mock mode only: act as an admin (there is no server to promote the account). */
  mockAdmin: (on: boolean) => Promise<void>
  logout: () => void
  setUser: (u: User) => void
  setView: (v: View) => void
  setFile: (k: DocKind, f: File | null) => void
  setText: (k: DocKind, text: string) => void
  setTyping: (k: DocKind, on: boolean) => void
  setCaseState: (s: string) => void
  setCaseType: (t: CaseType) => void
  setActiveGap: (id: string | null) => void
  run: () => Promise<void>
  reset: () => void
}

const MAX_BYTES = 100 * 1024 * 1024
const SESSION_KEY = 'cga.session'

function loadSession(): api.Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as api.Session) : null
  } catch {
    return null
  }
}

const initial = loadSession()
api.setToken(initial?.token ?? null)

export const useStore = create<State>((set, get) => {
  const startSession = (s: api.Session) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s))
    api.setToken(s.token)
    set({ token: s.token, user: s.user, view: 'chat' })
  }

  const switchRole = (s: api.Session) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s))
    api.setToken(s.token)
    set({ token: s.token, user: s.user, result: null, activeGap: null }) // a result may show lawyer suggestions for the old role
  }

  return {
    token: initial?.token ?? null,
    user: initial?.user ?? null,
    view: 'chat',
    files: {},
    texts: {},
    typing: {},
    caseType: 'CRIMINAL',
    caseState: '',
    phase: 'idle',
    progress: 0,
    stage: '',
    error: null,
    result: null,
    activeGap: null,

    login: async (email, password) => startSession(await api.login(email, password)),

    register: async (input) => startSession(await api.register(input)),

    // Both stay on the account page, which shows the forms for the new role.
    becomeLawyer: async (barCouncilId) => switchRole(await api.becomeLawyer(barCouncilId)),
    becomePublic: async () => switchRole(await api.becomePublic()),
    mockAdmin: async (on) => {
      switchRole(await api.mockSetAdmin(on))
      if (!on) set({ view: 'account' })
    },

    logout: () => {
      if (get().token) void api.reportLogout()
      localStorage.removeItem(SESSION_KEY)
      api.setToken(null)
      set({ token: null, user: null, view: 'chat', files: {}, texts: {}, typing: {}, caseType: 'CRIMINAL', caseState: '', phase: 'idle', result: null, error: null, activeGap: null })
    },

    setUser: (user) => {
      const { token } = get()
      if (token) localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user }))
      set({ user })
    },

    setView: (view) => set({ view }),

    setFile: (k, f) =>
      set((s) => {
        const files = { ...s.files }
        if (f && f.size > MAX_BYTES) return { error: `${f.name} exceeds 100 MB` }
        if (f) files[k] = f
        else delete files[k]
        return { files, typing: f ? { ...s.typing, [k]: false } : s.typing, error: null }
      }),

    setText: (k, text) => set((s) => ({ texts: { ...s.texts, [k]: text } })),

    setTyping: (k, on) => set((s) => ({ typing: { ...s.typing, [k]: on }, error: null })),

    setCaseState: (caseState) => set({ caseState }),

    // Files already chosen stay: the same slots exist in both types, only what is required changes.
    setCaseType: (caseType) => set({ caseType, error: null }),

    setActiveGap: (id) => set({ activeGap: id }),

    run: async () => {
      const { files, texts, typing, user, caseType, caseState } = get()
      set({ phase: 'running', progress: 0, stage: 'Starting', error: null, result: null })
      try {
        const state = caseState || user?.state || null
        // Each slot sends one thing: the typed text or the chosen file.
        const chosen = Object.fromEntries(Object.entries(files).filter(([k]) => !typing[k as DocKind]))
        const typed = Object.fromEntries(Object.entries(texts).filter(([k]) => typing[k as DocKind]))
        const result = await api.analyze(chosen, typed, caseType, state, (progress, stage) => set({ progress, stage }))
        set({ result, phase: 'done' })
      } catch (e) {
        set({ phase: 'error', error: e instanceof Error ? e.message : 'Unknown error' })
      }
    },

    reset: () => set({ files: {}, texts: {}, typing: {}, caseType: 'CRIMINAL', caseState: '', phase: 'idle', progress: 0, stage: '', error: null, result: null, activeGap: null }),
  }
})

// An expired or revoked token sends the user back to sign-in.
api.setUnauthorizedHandler(() => useStore.getState().logout())
