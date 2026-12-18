import { matchesVersion } from './version.js'
import type { Context } from 'hono'
import { Service } from 'honestjs'
import { AuthorizationService } from '../auth/services.js'
import { errorMessage, isAppError, toErrorBody } from '../errors/app-error.js'
import { AppLogger } from '../logging/logger.js'
import { BackgroundTasks } from '../ports/background.js'
import { DatabaseProvider, type SqlExecutor } from '../ports/database.js'
import { MonitoringProvider } from '../ports/monitoring.js'
import { OutboxPort, type OutboxWriter } from '../ports/outbox.js'
import type { Principal } from '../ports/auth.js'
import type {
  ControllerContext,
  DeferredEffect,
  LifecycleError,
  LifecycleOutcome,
  LifecyclePhase,
  OperationDefinition,
  PhaseError,
  PostResult,
  RawRequest,
  RequestMeta
} from './types.js'

class PhaseFailure extends Error {
  constructor(
    readonly phase: LifecyclePhase,
    readonly detail: PhaseError
  ) {
    super(detail.message)
  }
}

const readOnlyOutbox: OutboxWriter = {
  enqueueEmail() {
    return Promise.reject(new Error('Outbox writes require a write operation'))
  }
}

function fromThrown(error: unknown): PhaseError {
  if (isAppError(error)) {
    return { code: error.code, message: error.message, status: error.status, retryable: error.retryable, ...(error.details ? { details: error.details } : {}), cause: error }
  }
  return { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred', status: 500, retryable: false, cause: error }
}

export type BodyMode = 'json' | 'bytes' | 'none'

@Service()
export class LifecycleOrchestrator {
  constructor(
    private readonly database: DatabaseProvider,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxPort,
    private readonly logger: AppLogger,
    private readonly monitoring: MonitoringProvider,
    private readonly background: BackgroundTasks
  ) {}

  async run<TInput, TValue, TBody>(definition: OperationDefinition<TInput, TValue, TBody>, raw: RawRequest, request: RequestMeta): Promise<LifecycleOutcome<TBody>> {
    const span = this.monitoring.startSpan(`lifecycle ${definition.name}`, { 'lifecycle.mode': definition.mode })
    let principal: Principal | null = null
    let input: TInput | null = null
    let attempts = 0
    let failureHandled = false
    let committed = false

    const fail = async (phase: LifecyclePhase, detail: PhaseError): Promise<LifecycleOutcome<TBody>> => {
      const error: LifecycleError = { ...detail, phase }
      if (!failureHandled) {
        failureHandled = true
        try {
          await definition.post.onFailure({ phase, error, committed, input, principal, request })
        } catch (handlerError) {
          this.logger.error('lifecycle failure handler threw', { operation: definition.name, requestId: request.requestId, reason: errorMessage(handlerError) })
        }
      }
      if (error.status >= 500) {
        this.logger.error('lifecycle failed', { operation: definition.name, phase, code: error.code, requestId: request.requestId, reason: errorMessage(error.cause ?? error.message) })
        this.monitoring.recordError(error.cause ?? new Error(error.message), { 'lifecycle.operation': definition.name, 'lifecycle.phase': phase })
      }
      span.setAttribute('lifecycle.outcome', 'failure')
      span.setAttribute('lifecycle.phase', phase)
      span.fail(error.cause ?? new Error(error.message))
      span.end()
      return { status: 'failure', phase, error, attempts, committed }
    }

    const decision = await this.authorization.authorize(definition.security, raw.headers)
    if (!decision.ok) return fail('security', decision.error)
    principal = decision.principal
    // A tab may outlive a cookie change. This assertion can only narrow access;
    // it never supplies an identity or substitutes for authorization.
    const expectedOwner = raw.headers.get('x-lifetask-expected-owner')
    if (expectedOwner !== null && expectedOwner !== principal?.userId) {
      return fail('security', { code: 'UNAUTHENTICATED', status: 401, message: 'Session changed. Sign in again.', retryable: false })
    }

    if (raw.bodyError !== null) {
      return fail('pre', { code: 'VALIDATION_FAILED', message: raw.bodyError, status: 400, retryable: false })
    }
    try {
      const pre = await definition.pre({ raw, principal, request, reader: this.database.reader() })
      if (!pre.ok) return fail('pre', pre.error)
      input = pre.input
    } catch (error) {
      return fail('pre', fromThrown(error))
    }
    const validated = input as TInput

    const effects: DeferredEffect[] = []
    const execute = async (db: SqlExecutor, transactional: boolean, writer: OutboxWriter, attempt: number): Promise<Extract<PostResult<TBody>, { ok: true }>> => {
      const version = raw.headers.get('x-lifetask-version')
      if (version !== null && (!transactional || !principal || !await matchesVersion(db, this.database.interactiveTransactions, request, principal.userId, version))) {
        throw new PhaseFailure('controller', { code: 'CONFLICT', message: 'Record changed. Review again.', status: 409, retryable: false })
      }
      const context: ControllerContext<TInput> = {
        input: validated,
        principal,
        request,
        db,
        transactional,
        outbox: writer,
        attempt,
        afterCommit: (effect) => {
          if (!transactional) throw new Error('Deferred effects require a write operation')
          effects.push(effect)
        }
      }
      let value: TValue
      try {
        const result = await definition.controller(context)
        if (!result.ok) throw new PhaseFailure('controller', result.error)
        value = result.value
      } catch (error) {
        if (error instanceof PhaseFailure || this.database.isRetryable(error)) throw error
        if (this.database.isUniqueViolation(error)) throw new PhaseFailure('controller', { code: 'CONFLICT', message: 'A unique value is already in use', status: 409, retryable: false, cause: error })
        throw new PhaseFailure('controller', fromThrown(error))
      }
      try {
        const post = await definition.post.onSuccess({ ...context, value })
        if (!post.ok) throw new PhaseFailure('post', post.error)
        return post
      } catch (error) {
        if (error instanceof PhaseFailure || this.database.isRetryable(error)) throw error
        throw new PhaseFailure('post', fromThrown(error))
      }
    }

    const enqueued: string[] = []
    let result: Extract<PostResult<TBody>, { ok: true }>
    try {
      if (definition.mode === 'read') {
        attempts = 1
        result = await execute(this.database.reader(), false, readOnlyOutbox, 1)
      } else {
        result = await this.database.transaction(async (tx, attempt) => {
          attempts = attempt
          enqueued.length = 0
          effects.length = 0
          const writer = this.outbox.forTransaction(tx, (id) => enqueued.push(id))
          return execute(tx, true, writer, attempt)
        })
      }
    } catch (error) {
      if (errorMessage(error).includes('lifetask_stale_version')) return fail('commit', { code: 'CONFLICT', message: 'Record changed. Review again.', status: 409, retryable: false })
      if (error instanceof PhaseFailure) return fail(error.phase, error.detail)
      if (this.database.isUniqueViolation(error)) return fail('commit', { code: 'CONFLICT', message: 'A unique value is already in use', status: 409, retryable: false, cause: error })
      if (this.database.isRetryable(error)) {
        return fail('commit', { code: 'DATABASE_CONFLICT', message: 'The operation conflicted with concurrent activity', status: 503, retryable: true, cause: error })
      }
      return fail('commit', { ...fromThrown(error), code: isAppError(error) ? error.code : 'DATABASE_UNAVAILABLE', status: isAppError(error) ? error.status : 503, retryable: true, message: isAppError(error) ? error.message : 'The database rejected the operation' })
    }

    committed = definition.mode === 'write'
    for (const effect of effects) {
      if (effect.blocking) {
        try {
          await effect.run(this.database)
        } catch (error) {
          const detail = fromThrown(error)
          return fail('dispatch', isAppError(error) ? detail : { ...detail, code: 'DEPENDENCY_UNAVAILABLE', status: 502, retryable: true, message: `Post-commit step ${effect.name} failed` })
        }
      } else {
        this.background.schedule(
          effect.run(this.database).catch((error: unknown) => {
            this.logger.warn('deferred effect failed', { operation: definition.name, effect: effect.name, reason: errorMessage(error) })
          })
        )
      }
    }
    if (enqueued.length > 0) {
      try {
        this.outbox.dispatchAfterCommit(enqueued)
      } catch (error) {
        this.logger.warn('post-commit dispatch could not be scheduled', { operation: definition.name, reason: errorMessage(error) })
      }
    }
    span.setAttribute('lifecycle.outcome', 'success')
    span.end()
    return {
      status: 'success',
      httpStatus: result.status,
      body: result.body,
      headers: result.headers ?? {},
      transactional: definition.mode === 'write',
      attempts,
      enqueued: [...enqueued]
    }
  }

  async handle<TInput, TValue, TBody>(c: Context, definition: OperationDefinition<TInput, TValue, TBody>, bodyMode: BodyMode = 'json'): Promise<Response> {
    const requestId = (c.get('requestId' as never) as string | undefined) ?? crypto.randomUUID()
    const raw = await readRaw(c, bodyMode)
    const meta: RequestMeta = { requestId, method: c.req.method, path: c.req.path, receivedAt: Date.now() }
    const outcome = await this.run(definition, raw, meta)
    if (outcome.status === 'failure') {
      return c.json(toErrorBody(outcome.error, requestId), outcome.error.status as never)
    }
    c.header('x-lifetask-conditional-writes', '1')
    for (const [name, value] of Object.entries(outcome.headers)) c.header(name, value)
    if (outcome.httpStatus === 204) return c.body(null, 204)
    if (outcome.body instanceof Uint8Array) {
      const bytes = new Uint8Array(outcome.body)
      return c.body(bytes.buffer, outcome.httpStatus as never)
    }
    return c.json({ data: outcome.body } as never, outcome.httpStatus as never)
  }
}

async function readRaw(c: Context, bodyMode: BodyMode): Promise<RawRequest> {
  const base = { params: c.req.param() as Record<string, string>, query: c.req.query(), headers: c.req.raw.headers }
  if (bodyMode === 'none' || c.req.method === 'GET' || c.req.method === 'HEAD') return { ...base, body: undefined, bodyError: null }
  if (bodyMode === 'bytes') {
    return { ...base, body: new Uint8Array(await c.req.arrayBuffer()), bodyError: null }
  }
  const contentType = c.req.header('content-type') ?? ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return { ...base, body: undefined, bodyError: 'Content-Type must be application/json' }
  }
  try {
    return { ...base, body: await c.req.json(), bodyError: null }
  } catch {
    return { ...base, body: undefined, bodyError: 'Request body is not valid JSON' }
  }
}
