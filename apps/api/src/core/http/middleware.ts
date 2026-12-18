import type { Context, Next } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import type { IMiddleware } from 'honestjs'
import { toErrorBody } from '../errors/app-error.js'
import type { AppLogger } from '../logging/logger.js'

const requestIdPattern = /^[A-Za-z0-9._-]{8,64}$/

export function requestIdOf(c: Context): string {
  return (c.get('requestId' as never) as string | undefined) ?? 'unknown'
}

export class RequestContextMiddleware implements IMiddleware {
  constructor(private readonly logger: AppLogger) {}

  async use(c: Context, next: Next): Promise<void> {
    const incoming = c.req.header('x-request-id')
    const requestId = incoming !== undefined && requestIdPattern.test(incoming) ? incoming : crypto.randomUUID()
    c.set('requestId' as never, requestId as never)
    const started = Date.now()
    await next()
    c.header('x-request-id', requestId)
    this.logger.info('request completed', { requestId, method: c.req.method, path: c.req.path, status: c.res.status, durationMs: Date.now() - started })
  }
}

export class SecurityHeadersMiddleware implements IMiddleware {
  private readonly inner = secureHeaders()

  async use(c: Context, next: Next): Promise<Response | void> {
    return this.inner(c, next)
  }
}

export class CorsMiddleware implements IMiddleware {
  private readonly inner: ReturnType<typeof cors>

  constructor(origins: readonly string[]) {
    this.inner = cors({
      origin: (origin) => (origins.includes(origin) ? origin : null),
      credentials: true,
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['content-type', 'authorization', 'x-request-id', 'x-filename', 'x-lifetask-expected-owner', 'x-lifetask-version'],
      exposeHeaders: ['x-request-id', 'location'],
      maxAge: 600
    })
  }

  async use(c: Context, next: Next): Promise<Response | void> {
    return this.inner(c, next)
  }
}

export class BodyLimitMiddleware implements IMiddleware {
  private readonly standard: ReturnType<typeof bodyLimit>
  private readonly upload: ReturnType<typeof bodyLimit>

  constructor(standardBytes: number, uploadBytes: number) {
    const onError = (c: Context): Response =>
      c.json(toErrorBody({ code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large', retryable: false }, requestIdOf(c)), 413)
    this.standard = bodyLimit({ maxSize: standardBytes, onError })
    this.upload = bodyLimit({ maxSize: uploadBytes, onError })
  }

  async use(c: Context, next: Next): Promise<Response | void> {
    const handler = c.req.path === '/files' || c.req.path.startsWith('/files/') ? this.upload : this.standard
    return handler(c, next)
  }
}

interface Bucket {
  count: number
  resetAt: number
}

export class RateLimitMiddleware implements IMiddleware {
  private readonly buckets = new Map<string, Bucket>()

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now
  ) {}

  private key(c: Context): string {
    const forwarded = c.req.header('cf-connecting-ip')
    if (forwarded) return forwarded
    const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined
    return env?.incoming?.socket?.remoteAddress ?? 'local'
  }

  async use(c: Context, next: Next): Promise<Response | void> {
    if (c.req.path.startsWith('/health')) return next()
    const now = this.now()
    if (this.buckets.size > 10_000) {
      for (const [key, bucket] of this.buckets) if (bucket.resetAt <= now) this.buckets.delete(key)
    }
    const key = this.key(c)
    const bucket = this.buckets.get(key)
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs })
      return next()
    }
    bucket.count += 1
    if (bucket.count > this.max) {
      c.header('retry-after', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))))
      return c.json(toErrorBody({ code: 'RATE_LIMITED', message: 'Too many requests', retryable: true }, requestIdOf(c)), 429)
    }
    return next()
  }
}
