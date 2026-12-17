import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { IFilter } from 'honestjs'
import { errorMessage, isAppError, toErrorBody } from '../errors/app-error.js'
import type { AppLogger } from '../logging/logger.js'
import { requestIdOf } from './middleware.js'

const codeByStatus: Record<number, string> = {
  400: 'VALIDATION_FAILED',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  429: 'RATE_LIMITED'
}

export function renderError(logger: AppLogger, error: unknown, c: Context): Response {
  const requestId = requestIdOf(c)
  if (isAppError(error)) {
    return c.json(toErrorBody(error, requestId), error.status as never)
  }
  if (error instanceof HTTPException) {
    const code = codeByStatus[error.status] ?? (error.status >= 500 ? 'INTERNAL_ERROR' : 'VALIDATION_FAILED')
    const message = error.status === 403 ? 'Access denied' : error.status >= 500 ? 'An unexpected error occurred' : error.message || 'Request rejected'
    return c.json(toErrorBody({ code, message, retryable: false }, requestId), error.status)
  }
  logger.error('unhandled error', { requestId, path: c.req.path, reason: errorMessage(error) })
  return c.json(toErrorBody({ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred', retryable: false }, requestId), 500)
}

export class AppErrorFilter implements IFilter {
  constructor(private readonly logger: AppLogger) {}

  catch(exception: Error, context: Context): Response {
    return renderError(this.logger, exception, context)
  }
}

export function notFoundResponse(c: Context): Response {
  return c.json(toErrorBody({ code: 'NOT_FOUND', message: `No route matches ${c.req.method} ${c.req.path}`, retryable: false }, requestIdOf(c)), 404)
}
