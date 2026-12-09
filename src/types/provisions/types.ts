/** Invoked & made out · invoked but an ingredient missing · should have been invoked · invoked but not checked. */
export type ProvisionStatus = 'APPLIED' | 'APPLIED_NOT_MADE_OUT' | 'NOT_APPLIED' | 'NOT_IN_LIST'

export type IngredientStatus = 'SUPPORTED' | 'NOT_DISCUSSED' | 'NO_EVIDENCE' | 'NOT_CHECKED'

/** A fact on record, with where it was read, e.g. "FIR · fir.pdf · p.3". */
export interface Evidence {
  text: string
  source: string
}

export interface Ingredient {
  text: string
  status: IngredientStatus
  evidence: Evidence[]
}

export interface Provision {
  /** "s1", "s2"...; precedents found for it list this id in gapIds. */
  id: string
  title: string
  /** e.g. "Section 103(1) BNS (formerly IPC 302)". */
  citation: string
  status: ProvisionStatus
  /** As the record writes it, e.g. "u/s 302 IPC". */
  citedAs: string | null
  citedIn: Evidence[]
  ingredients: Ingredient[]
  note: string | null
}

export interface ProvisionReview {
  /** BNS or IPC (criminal cases); null for civil cases or when the record doesn't settle it. */
  regime: 'BNS' | 'IPC' | null
  offenceDate: string | null
  regimeReason: string | null
  items: Provision[]
}
