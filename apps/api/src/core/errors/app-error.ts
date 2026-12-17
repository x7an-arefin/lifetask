export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'READ_ONLY_VIOLATION'
  | 'DATABASE_CONFLICT'
  | 'DATABASE_UNAVAILABLE'
  | 'DEPENDENCY_UNAVAILABLE'
  | 'NOT_SUPPORTED'
  | 'MISCONFIGURED'
  | 'TIMEOUT'
  | 'INTERNAL_ERROR'

const statusByCode: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  READ_ONLY_VIOLATION: 500,
  DATABASE_CONFLICT: 503,
  DATABASE_UNAVAILABLE: 503,
  DEPENDENCY_UNAVAILABLE: 503,
  NOT_SUPPORTED: 501,
  MISCONFIGURED: 500,
  TIMEOUT: 504,
  INTERNAL_ERROR: 500
}

const retryableCodes: ReadonlySet<ErrorCode> = new Set(['RATE_LIMITED', 'DATABASE_CONFLICT', 'DATABASE_UNAVAILABLE', 'DEPENDENCY_UNAVAILABLE', 'TIMEOUT'])

export interface AppErrorOptions {
  status?: number
  retryable?: boolean
  details?: Record<string, unknown>
  cause?: unknown
}

export class AppError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly retryable: boolean
  readonly details: Record<string, unknown> | undefined

  constructor(code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'AppError'
    this.code = code
    this.status = options.status ?? statusByCode[code]
    this.retryable = options.retryable ?? retryableCodes.has(code)
    this.details = options.details
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError
}

export function errorMessage(value: unknown): string {
  return value instanceof Error ? value.message : String(value)
}

export interface ErrorBody {
  error: {
    code: string
    message: string
    retryable: boolean
    requestId: string
    details?: Record<string, unknown>
  }
}

export function toErrorBody(error: { code: string; message: string; retryable: boolean; details?: Record<string, unknown> | undefined }, requestId: string): ErrorBody {
  return {
    error: {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      requestId,
      ...(error.details === undefined ? {} : { details: error.details })
    }
  }
}
