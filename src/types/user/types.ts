export interface User {
  id: string
  email: string
  name: string
  role: AccountType | 'CLERK' | 'ADMIN'
  plan: string
  country: string
  state: string | null
  highCourt: string | null
  city: string | null
  pincode: string | null
  createdAt: string | null
  lastLoginAt: string | null
}

export interface Activity {
  id: string
  type: string
  caseId: string | null
  summary: string
  details: Record<string, unknown> | null
  ip: string | null
  userAgent: string | null
  at: string
}

/** PUBLIC: someone checking their own case, who gets lawyer suggestions. LAWYER: can list themselves. */
export type AccountType = 'PUBLIC' | 'LAWYER'

export interface RegisterInput {
  name: string
  email: string
  password: string
  accountType: AccountType
  country: string
  state: string
  city: string
  pincode: string
}
