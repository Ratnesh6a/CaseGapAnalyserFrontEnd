import type { CourtTier } from '../../lib/courts'

export interface Precedent {
  id: string
  title: string
  court: string
  year: number
  citation: string
  relevance: string
  url: string
  gapIds: string[]
  /** Supreme Court, then the user's state High Court, then others. */
  tier: CourtTier
  tierLabel: string
  /** Where it was found, e.g. "Supreme Court Judgments". */
  source: string
  /** The search query that returned it. */
  searchQuery?: string
}

/** One search the AI service ran to find precedents. */
export interface SearchLog {
  query: string
  source: string
  gapId?: string | null
  courtFilter?: string | null
  resultCount?: number | null
  at?: string | null
}
