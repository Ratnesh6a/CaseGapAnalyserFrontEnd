import type { Side } from '../../lib/chatApi'

export const ACCEPT = '.pdf,.docx,.txt,.jpg,.jpeg,.png'
export const MAX_BYTES = 100 * 1024 * 1024
export const MODEL_KEY = 'cga.chatModel'
export const FILE_PATTERN = /\.(pdf|docx|txt|jpe?g|png)$/i

export const SIDES: { side: Side; label: string; group: string; hint: string }[] = [
  { side: 'ACCUSED', label: 'I am the Accused', group: 'Criminal case', hint: 'Defence arguments' },
  { side: 'PROSECUTION', label: 'I am the Prosecution', group: 'Criminal case', hint: 'How to prove the charge' },
  { side: 'PLAINTIFF', label: 'I am the Plaintiff / Petitioner', group: 'Civil case', hint: 'Why the claim should succeed' },
  { side: 'DEFENDANT', label: 'I am the Defendant / Respondent', group: 'Civil case', hint: 'Why the claim should fail' },
]

export const STEPS = ['Upload', 'Draft', 'Pick a side', 'Arguments'] as const

export const EXAMPLES = [
  'Read my FIR and explain the case in simple English',
  'Draft a case brief from these facts',
  'What are the weak points in this charge sheet?',
]
