export type ErrorCode =
  | "invalid_input"
  | "unauthenticated"
  | "forbidden"
  | "csrf"
  | "step_up_required"
  | "rate_limited"
  | "invalid_token"
  | "invalid_credentials"
  | "mfa_required"
  | "mfa_locked"
  | "password_policy"
  | "conflict"
  | "not_found"
  | "unavailable";

const STATUS: Record<ErrorCode, number> = {
  invalid_input: 400,
  unauthenticated: 401,
  forbidden: 403,
  csrf: 403,
  step_up_required: 403,
  rate_limited: 429,
  invalid_token: 400,
  invalid_credentials: 401,
  mfa_required: 401,
  mfa_locked: 429,
  password_policy: 422,
  conflict: 409,
  not_found: 404,
  unavailable: 503,
};

/** Error with a stable code and a user-safe message. Never carries secrets or internal detail. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fields: Record<string, string> | undefined;
  readonly retryAfterSec: number | undefined;

  constructor(code: ErrorCode, message: string, opts: { fields?: Record<string, string>; retryAfterSec?: number } = {}) {
    super(message);
    this.code = code;
    this.status = STATUS[code];
    this.fields = opts.fields;
    this.retryAfterSec = opts.retryAfterSec;
  }
}
