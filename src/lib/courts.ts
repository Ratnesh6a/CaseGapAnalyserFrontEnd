// Mirrors backend com.casegap.courts.IndianStates / CourtTier. The backend is the source of truth for
// real results (it sends `tier` on every judgment); this copy feeds the sign-up form and the mock mode.

export type CourtTier = 'SUPREME_COURT' | 'STATE_HIGH_COURT' | 'OTHER_HIGH_COURT' | 'OTHER'

export const TIER_ORDER: CourtTier[] = ['SUPREME_COURT', 'STATE_HIGH_COURT', 'OTHER_HIGH_COURT', 'OTHER']

export const INDIA = 'India'

export const COUNTRIES = [INDIA, 'Bangladesh', 'Nepal', 'Sri Lanka', 'United Arab Emirates', 'United Kingdom', 'United States', 'Other']

interface IndianState {
  name: string
  highCourt: string
  keywords: string[]
}

const GAUHATI = ['gauhati', 'guwahati']
const PH = ['punjab haryana']
const BOMBAY = ['bombay']
const CALCUTTA = ['calcutta']
const MADRAS = ['madras']
const KERALA = ['kerala']
const JK = ['jammu kashmir']
const JK_HC = 'High Court of Jammu and Kashmir and Ladakh'

export const INDIAN_STATES: IndianState[] = [
  { name: 'Andhra Pradesh', highCourt: 'Andhra Pradesh High Court', keywords: ['andhra pradesh'] },
  { name: 'Arunachal Pradesh', highCourt: 'Gauhati High Court', keywords: GAUHATI },
  { name: 'Assam', highCourt: 'Gauhati High Court', keywords: GAUHATI },
  { name: 'Bihar', highCourt: 'Patna High Court', keywords: ['patna'] },
  { name: 'Chhattisgarh', highCourt: 'Chhattisgarh High Court', keywords: ['chhattisgarh'] },
  { name: 'Goa', highCourt: 'Bombay High Court', keywords: BOMBAY },
  { name: 'Gujarat', highCourt: 'Gujarat High Court', keywords: ['gujarat'] },
  { name: 'Haryana', highCourt: 'Punjab and Haryana High Court', keywords: PH },
  { name: 'Himachal Pradesh', highCourt: 'Himachal Pradesh High Court', keywords: ['himachal pradesh'] },
  { name: 'Jharkhand', highCourt: 'Jharkhand High Court', keywords: ['jharkhand'] },
  { name: 'Karnataka', highCourt: 'Karnataka High Court', keywords: ['karnataka'] },
  { name: 'Kerala', highCourt: 'Kerala High Court', keywords: KERALA },
  { name: 'Madhya Pradesh', highCourt: 'Madhya Pradesh High Court', keywords: ['madhya pradesh'] },
  { name: 'Maharashtra', highCourt: 'Bombay High Court', keywords: BOMBAY },
  { name: 'Manipur', highCourt: 'Manipur High Court', keywords: ['manipur'] },
  { name: 'Meghalaya', highCourt: 'Meghalaya High Court', keywords: ['meghalaya'] },
  { name: 'Mizoram', highCourt: 'Gauhati High Court', keywords: GAUHATI },
  { name: 'Nagaland', highCourt: 'Gauhati High Court', keywords: GAUHATI },
  { name: 'Odisha', highCourt: 'Orissa High Court', keywords: ['orissa', 'odisha'] },
  { name: 'Punjab', highCourt: 'Punjab and Haryana High Court', keywords: PH },
  { name: 'Rajasthan', highCourt: 'Rajasthan High Court', keywords: ['rajasthan'] },
  { name: 'Sikkim', highCourt: 'Sikkim High Court', keywords: ['sikkim'] },
  { name: 'Tamil Nadu', highCourt: 'Madras High Court', keywords: MADRAS },
  { name: 'Telangana', highCourt: 'Telangana High Court', keywords: ['telangana'] },
  { name: 'Tripura', highCourt: 'Tripura High Court', keywords: ['tripura'] },
  { name: 'Uttar Pradesh', highCourt: 'Allahabad High Court', keywords: ['allahabad'] },
  { name: 'Uttarakhand', highCourt: 'Uttarakhand High Court', keywords: ['uttarakhand', 'uttaranchal'] },
  { name: 'West Bengal', highCourt: 'Calcutta High Court', keywords: CALCUTTA },
  { name: 'Andaman and Nicobar Islands', highCourt: 'Calcutta High Court', keywords: CALCUTTA },
  { name: 'Chandigarh', highCourt: 'Punjab and Haryana High Court', keywords: PH },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', highCourt: 'Bombay High Court', keywords: BOMBAY },
  { name: 'Delhi', highCourt: 'Delhi High Court', keywords: ['delhi'] },
  { name: 'Jammu and Kashmir', highCourt: JK_HC, keywords: JK },
  { name: 'Ladakh', highCourt: JK_HC, keywords: JK },
  { name: 'Lakshadweep', highCourt: 'Kerala High Court', keywords: KERALA },
  { name: 'Puducherry', highCourt: 'Madras High Court', keywords: MADRAS },
]

function normalize(text: string): string {
  const words = text.toLowerCase().replace(/[^a-z]+/g, ' ').trim()
  return ` ${words} `.replace(/ and /g, ' ').trim().replace(/ +/g, ' ')
}

export function findState(name?: string | null): IndianState | undefined {
  if (!name) return undefined
  const key = normalize(name)
  return INDIAN_STATES.find((s) => normalize(s.name) === key)
}

export function classifyCourt(court: string, state?: string | null): CourtTier {
  const c = normalize(court ?? '')
  if (c.includes('supreme court')) return 'SUPREME_COURT'
  if (!c.includes('high court')) return 'OTHER'
  const st = findState(state)
  return st && st.keywords.some((k) => c.includes(k)) ? 'STATE_HIGH_COURT' : 'OTHER_HIGH_COURT'
}

export function tierLabel(tier: CourtTier, state?: string | null): string {
  if (tier === 'SUPREME_COURT') return 'Supreme Court'
  if (tier === 'STATE_HIGH_COURT') return findState(state)?.highCourt ?? 'Selected High Court'
  if (tier === 'OTHER_HIGH_COURT') return 'Other High Courts'
  return 'Other courts & tribunals'
}
