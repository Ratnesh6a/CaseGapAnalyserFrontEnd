export type DocKind = 'fir' | 'judgment' | 'civil' | 'facts'

/** Criminal needs FIR + judgment; civil needs judgment + the civil record (plaint, written statement…). */
export type CaseType = 'CRIMINAL' | 'CIVIL'

export interface DocSpec {
  kind: DocKind
  label: string
  hint: string
  required: boolean
  maxPages?: number
}
