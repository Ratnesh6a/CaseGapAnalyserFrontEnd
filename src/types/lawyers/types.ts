import type { CaseType } from '../documents/types'

/** A suggested lawyer, as the backend's LawyerViews.Card sends it. */
export interface LawyerCard {
  id: string
  name: string
  address: string
  city: string
  state: string
  pincode: string
  practiceAreas: CaseType[]
  experienceYears: number
  highCourtCases: number
  supremeCourtCases: number
  /** Average out of 5; null before the first rating. */
  rating: number | null
  ratingCount: number
  phone: string
  /** Why they were picked. */
  match: 'PINCODE' | 'CITY' | 'STATE'
}

export interface PendingFeedback {
  contactId: string
  lawyerId: string
  lawyerName: string
  lawyerCity: string
  contactedAt: string
}

/** What a lawyer fills in for their own listing. */
export interface LawyerProfileInput {
  name: string
  phone: string
  address: string
  city: string
  state: string
  pincode: string
  practiceAreas: CaseType[]
  enrollmentNo: string
  barCouncil: string
  experienceYears: number
  highCourtCases: number
  supremeCourtCases: number
}

export interface LawyerListing extends LawyerProfileInput {
  id: string
  verified: boolean
  status: 'PENDING_VERIFICATION' | 'LISTED' | 'NOT_PAID'
  listedUntil: string | null
  rating: number | null
  ratingCount: number
}
