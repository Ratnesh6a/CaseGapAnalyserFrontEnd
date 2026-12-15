/**
 * Errors in the UI. The MESSAGES are not here: the backend owns them (and the AI service's) and serves one
 * list at GET /api/errors, which loadErrors() fetches once. This file only names the codes the UI raises itself,
 * so they are type-checked, and turns a code into the fetched message.
 *
 * Add a new error in the backend's ErrorCode.java (or the AI service's errors.py), then use its name here.
 * Until the list has loaded (or with no backend, in mock mode) a readable fallback is made from the code name.
 */
const API = import.meta.env.VITE_API_URL as string | undefined

export enum ErrorCode {
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  SESSION_USER_NOT_FOUND = 'SESSION_USER_NOT_FOUND',
  ALREADY_LAWYER = 'ALREADY_LAWYER',
  ALREADY_PUBLIC = 'ALREADY_PUBLIC',
  ACCOUNT_TYPE_LOCKED = 'ACCOUNT_TYPE_LOCKED',
  OTP_INVALID = 'OTP_INVALID',
  LAWYER_NEEDS_LOCATION = 'LAWYER_NEEDS_LOCATION',
  LAWYER_NOT_FOUND = 'LAWYER_NOT_FOUND',
  CALL_ALREADY_ANSWERED = 'CALL_ALREADY_ANSWERED',
  CHAT_FILE_TYPE_NOT_ALLOWED = 'CHAT_FILE_TYPE_NOT_ALLOWED',
  NOT_SIGNED_IN = 'NOT_SIGNED_IN',
  INVALID_MONTHS = 'INVALID_MONTHS',
  ANALYSIS_FAILED = 'ANALYSIS_FAILED',
  FILE_NAMED_TOO_LARGE = 'FILE_NAMED_TOO_LARGE',
  SOMETHING_WENT_WRONG = 'SOMETHING_WENT_WRONG',
}

let catalogue: Record<string, string> = {}
let loading: Promise<void> | null = null

/** Fetches every error message from the backend (once). Safe to call again; failures just keep the fallback. */
export function loadErrors(): Promise<void> {
  if (!API) return Promise.resolve() // mock mode: no backend
  loading ??= fetch(`${API}/api/errors`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((b: { errors: { code: string; message: string }[] }) => {
      catalogue = Object.fromEntries(b.errors.map((e) => [e.code, e.message]))
    })
    .catch(() => { loading = null }) // try again next time an error is built
  return loading
}

/** "INVALID_CREDENTIALS" -> "Invalid credentials": used only until the real message has loaded. */
const readable = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ')

/** An error with a code. `message` is safe to show. `code` is a known ErrorCode, or the server's own string. */
export class AppError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'AppError'
    this.code = code
  }
}

/** Builds the error for a code, with its message from the backend: appError(ErrorCode.FILE_NAMED_TOO_LARGE, name). */
export function appError(code: ErrorCode, ...args: (string | number)[]): AppError {
  if (!catalogue[code]) void loadErrors()
  let i = 0
  const text = (catalogue[code] ?? readable(code)).replace(/%s/g, () => String(args[i++] ?? ''))
  return new AppError(code, text)
}

/** The text to show for anything that was thrown. */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** Turns a failed fetch response (Spring's ProblemDetail, with the server's `code`) into an AppError. */
export async function problemError(res: Response): Promise<AppError> {
  let code = `HTTP_${res.status}`
  let detail = `${res.status} ${res.statusText}`
  try {
    const body = await res.json()
    code = body.code ?? code
    detail = body.detail ?? body.message ?? detail
  } catch {
    /* not JSON */
  }
  return new AppError(code, detail)
}
