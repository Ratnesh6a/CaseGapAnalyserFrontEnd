export interface Finding {
  id: string
  text: string
  /** Where it was read from, e.g. "FIR · fir.pdf · p.3". */
  source: string
  confidence?: number
}

export interface Gap extends Finding {
  severity: 'high' | 'medium' | 'low'
  why: string
}
