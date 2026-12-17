import type { Principal, SecurityRequirement } from '../ports/auth.js'
import type { SqlExecutor } from '../ports/database.js'
import type { OutboxWriter } from '../ports/outbox.js'

export type LifecyclePhase = 'security' | 'pre' | 'controller' | 'post' | 'commit' | 'dispatch'

export interface PhaseError {
  code: string
  message: string
  status: number
  retryable: boolean
  details?: Record<string, unknown>
  cause?: unknown
}

export interface LifecycleError extends PhaseError {
  phase: LifecyclePhase
}

export interface RequestMeta {
  requestId: string
  method: string
  path: string
  receivedAt: number
}

export interface RawRequest {
  params: Readonly<Record<string, string>>
  query: Readonly<Record<string, string>>
  headers: Headers
  body: unknown
  bodyError: string | null
}

export interface PreContext {
  readonly raw: RawRequest
  readonly principal: Principal | null
  readonly request: RequestMeta
  readonly reader: SqlExecutor
}

export type PreResult<T> = { ok: true; input: T } | { ok: false; error: PhaseError }

export interface DeferredEffect {
  readonly name: string
  readonly blocking: boolean
  run(db: SqlExecutor): Promise<void>
}

export interface ControllerContext<TInput> {
  readonly input: TInput
  readonly principal: Principal | null
  readonly request: RequestMeta
  readonly db: SqlExecutor
  readonly transactional: boolean
  readonly outbox: OutboxWriter
  readonly attempt: number
  afterCommit(effect: DeferredEffect): void
}

export type ControllerResult<T> = { ok: true; value: T } | { ok: false; error: PhaseError }

export interface PostContext<TInput, TValue> extends ControllerContext<TInput> {
  readonly value: TValue
}

export type PostResult<T> = { ok: true; status: number; body: T; headers?: Record<string, string> } | { ok: false; error: PhaseError }

export interface FailureContext<TInput> {
  readonly phase: LifecyclePhase
  readonly error: LifecycleError
  readonly committed: boolean
  readonly input: TInput | null
  readonly principal: Principal | null
  readonly request: RequestMeta
}

export interface PostHandlers<TInput, TValue, TBody> {
  onSuccess(context: PostContext<TInput, TValue>): Promise<PostResult<TBody>>
  onFailure(context: FailureContext<TInput>): Promise<void>
}

export type LifecycleOutcome<T> =
  | {
      status: 'success'
      httpStatus: number
      body: T
      headers: Record<string, string>
      transactional: boolean
      attempts: number
      enqueued: readonly string[]
    }
  | { status: 'failure'; phase: LifecyclePhase; error: LifecycleError; attempts: number; committed: boolean }

export interface OperationDefinition<TInput, TValue, TBody> {
  readonly name: string
  readonly mode: 'read' | 'write'
  readonly security: SecurityRequirement
  readonly pre: (context: PreContext) => Promise<PreResult<TInput>>
  readonly controller: (context: ControllerContext<TInput>) => Promise<ControllerResult<TValue>>
  readonly post: PostHandlers<TInput, TValue, TBody>
}

export function phaseError(code: string, message: string, status: number, extra: Partial<Pick<PhaseError, 'retryable' | 'details' | 'cause'>> = {}): PhaseError {
  return { code, message, status, retryable: extra.retryable ?? false, ...(extra.details ? { details: extra.details } : {}), ...(extra.cause === undefined ? {} : { cause: extra.cause }) }
}

export function preOk<T>(input: T): PreResult<T> {
  return { ok: true, input }
}

export function preFail<T = never>(code: string, message: string, status: number, details?: Record<string, unknown>): PreResult<T> {
  return { ok: false, error: phaseError(code, message, status, details ? { details } : {}) }
}

export function controllerOk<T>(value: T): ControllerResult<T> {
  return { ok: true, value }
}

export function controllerFail<T = never>(code: string, message: string, status: number, details?: Record<string, unknown>): ControllerResult<T> {
  return { ok: false, error: phaseError(code, message, status, details ? { details } : {}) }
}

export function postOk<T>(status: number, body: T, headers?: Record<string, string>): PostResult<T> {
  return headers ? { ok: true, status, body, headers } : { ok: true, status, body }
}

export async function noFailureAction(): Promise<void> {
  return undefined
}
