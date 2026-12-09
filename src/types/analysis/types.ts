import type { CaseType } from '../documents/types'
import type { Finding, Gap } from '../findings/types'
import type { Precedent, SearchLog } from '../precedents/types'
import type { ProvisionReview } from '../provisions/types'

export interface AnalysisResult {
  /** Backend case id; absent in mock mode. */
  caseId?: string
  caseTitle: string
  caseType: CaseType
  /** State the precedents were ranked for, and its High Court. */
  state?: string | null
  highCourt?: string | null
  /** Uploaded files the facts were read from. */
  documents: { type: string; fileName: string }[]
  onRecord: Finding[]
  gaps: Gap[]
  /** Already in display order: Supreme Court, state High Court, others. */
  precedents: Precedent[]
  searches: SearchLog[]
  /** Which sections/provisions apply and whether the record applied them; null on older cases. */
  provisions: ProvisionReview | null
}

export type Phase = 'idle' | 'running' | 'done' | 'error'
