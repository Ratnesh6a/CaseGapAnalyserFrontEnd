import type { Activity, User } from '../user/types'

export interface AdminUserRow {
  id: string
  email: string
  name: string
  role: User['role']
  plan: string
  country: string
  state: string | null
  createdAt: string | null
  lastLoginAt: string | null
  usedQuota: number
}

export interface AdminCaseRow {
  id: string
  title: string
  caseType: string
  state: string | null
  status: string
  gapCount: number
  judgmentCount: number
  createdAt: string
}

/** ADD: something created or sent. UPDATE: something changed. DELETE: something removed. OTHER: sign-ins, views, analysis. */
export type ActivityAction = 'ADD' | 'UPDATE' | 'DELETE' | 'OTHER'

export interface AdminUserTrack {
  user: User
  cases: AdminCaseRow[]
  activity: { activity: Activity; action: ActivityAction }[]
}

export interface AdminOtp {
  active: boolean
  code: string | null
  sentAt: string | null
  expiresAt: string | null
  secondsLeft: number
  attemptsUsed: number
  maxAttempts: number
}

export interface AdminActivityRow {
  activity: Activity
  action: ActivityAction
  userName: string | null
  userEmail: string | null
}

export type LawyerFilter = 'ALL' | 'PENDING' | 'LISTED' | 'UNPAID'

export interface AdminLawyer {
  id: string
  userId: string | null
  name: string
  phone: string
  address: string
  city: string
  state: string
  pincode: string
  practiceAreas: string[]
  enrollmentNo: string
  barCouncil: string | null
  experienceYears: number
  highCourtCases: number
  supremeCourtCases: number
  verified: boolean
  status: 'PENDING_VERIFICATION' | 'LISTED' | 'NOT_PAID'
  listedUntil: string | null
  rating: number | null
  ratingCount: number
  subscriptions: { months: number; from: string; until: string; note: string | null; at: string }[]
  addedBy: 'SELF' | 'ADMIN'
  createdAt: string
  updatedAt: string
}
