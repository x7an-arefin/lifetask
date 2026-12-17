import { AuthorizationService, PermissionService, SessionService } from '../../src/core/auth/services.js'
import { LifecycleOrchestrator } from '../../src/core/lifecycle/orchestrator.js'
import type { RawRequest, RequestMeta } from '../../src/core/lifecycle/types.js'
import { AppLogger } from '../../src/core/logging/logger.js'
import { AuthenticationProvider, type AuthHealth, type PermissionRequest, type Principal } from '../../src/core/ports/auth.js'
import { BackgroundTasks } from '../../src/core/ports/background.js'
import { DatabaseProvider, type DatabaseHealth, type QueryResult, type SqlValue, type TransactionWork } from '../../src/core/ports/database.js'
import { EmailProvider, type EmailAccepted, type EmailMessage, type EmailProviderHealth, type EmailSendOptions } from '../../src/core/ports/email.js'
import { SqliteDatabase } from '../../src/infrastructure/database/sqlite.js'
import { EmailOutbox, type OutboxOptions } from '../../src/infrastructure/email/outbox.js'
import { NoopMonitoring } from '../../src/infrastructure/monitoring/noop.js'
import { FixedClock } from '../../src/shared/time.js'
import { applySqliteMigrations } from './harness.js'

export class StubAuth extends AuthenticationProvider {
  readonly name = 'stub'
  principal: Principal | null = { userId: 'user-1', email: 'user-1@example.test', roles: ['user'], sessionId: 's-1' }
  allowed = true

  constructor(private readonly trace: string[]) {
    super()
  }

  async handle(): Promise<Response> {
    return new Response(null, { status: 404 })
  }

  async resolvePrincipal(): Promise<Principal | null> {
    this.trace.push('security')
    return this.principal
  }

  hasPermission(_roles: readonly string[], _permission: PermissionRequest): boolean {
    return this.allowed
  }

  async health(): Promise<AuthHealth> {
    return { state: 'ready', detail: 'stub' }
  }
}

export class RetryableConflict extends Error {
  readonly retryable = true
}

export class TracingDatabase extends DatabaseProvider {
  readonly name = 'tracing'
  readonly dialect = 'sqlite' as const
  readonly interactiveTransactions = true
  conflictsRemaining = 0
  maxRetries = 3
  transactions = 0

  constructor(
    readonly inner: SqliteDatabase,
    private readonly trace: string[]
  ) {
    super()
  }

  query<T = Record<string, unknown>>(sql: string, params?: readonly SqlValue[]): Promise<QueryResult<T>> {
    return this.inner.query<T>(sql, params)
  }

  async transaction<T>(work: TransactionWork<T>): Promise<T> {
    let attempt = 1
    for (;;) {
      try {
        return await this.inner.transaction(async (tx) => {
          this.transactions += 1
          this.trace.push('tx:begin')
          const result = await work(tx, attempt)
          if (this.conflictsRemaining > 0) {
            this.conflictsRemaining -= 1
            this.trace.push('tx:conflict')
            throw new RetryableConflict('serialization failure')
          }
          this.trace.push('tx:commit')
          return result
        })
      } catch (error) {
        if (!this.isRetryable(error)) this.trace.push('tx:rollback')
        if (!this.isRetryable(error) || attempt > this.maxRetries) throw error
        attempt += 1
      }
    }
  }

  isRetryable(error: unknown): boolean {
    return error instanceof RetryableConflict
  }

  isUniqueViolation(error: unknown): boolean {
    return this.inner.isUniqueViolation(error)
  }

  health(): Promise<DatabaseHealth> {
    return this.inner.health()
  }

  close(): Promise<void> {
    return this.inner.close()
  }

  authDatabase(): unknown {
    return this.inner.authDatabase()
  }
}

export class RecordingEmail extends EmailProvider {
  readonly name = 'recording'
  readonly confirmsDelivery = true
  readonly sent: Array<{ message: EmailMessage; options: EmailSendOptions }> = []
  onSend: (message: EmailMessage, options: EmailSendOptions) => Promise<EmailAccepted> = async (_message, options) => ({
    providerMessageId: `provider-${options.idempotencyKey}`,
    providerStatus: 'queued'
  })

  async send(message: EmailMessage, options: EmailSendOptions): Promise<EmailAccepted> {
    this.sent.push({ message, options })
    return this.onSend(message, options)
  }

  health(): EmailProviderHealth {
    return { state: 'ready', detail: 'recording' }
  }
}

export class CollectingBackground extends BackgroundTasks {
  readonly tasks: Promise<unknown>[] = []

  schedule(task: Promise<unknown>): void {
    this.tasks.push(task)
  }

  async settle(): Promise<void> {
    while (this.tasks.length > 0) await this.tasks.shift()
  }
}

export const outboxOptions: OutboxOptions = {
  from: 'no-reply@example.test',
  maxAttempts: 3,
  backoff: { baseMs: 1000, maxMs: 60_000, jitter: 0.2 },
  processingTimeoutMs: 60_000,
  sendTimeoutMs: 200,
  batchSize: 10,
  webhookSecret: 'kit-webhook-secret-kit-webhook-secret'
}

export interface LifecycleKit {
  trace: string[]
  sqlite: SqliteDatabase
  database: TracingDatabase
  auth: StubAuth
  email: RecordingEmail
  outbox: EmailOutbox
  background: CollectingBackground
  clock: FixedClock
  orchestrator: LifecycleOrchestrator
  raw(body?: unknown): RawRequest
  meta: RequestMeta
  count(table: string): Promise<number>
  close(): Promise<void>
}

export async function createLifecycleKit(options: Partial<OutboxOptions> = {}): Promise<LifecycleKit> {
  const trace: string[] = []
  const sqlite = new SqliteDatabase(':memory:')
  await applySqliteMigrations(sqlite)
  await sqlite.exec('CREATE TABLE ledger (id TEXT PRIMARY KEY, entry TEXT NOT NULL)')
  const database = new TracingDatabase(sqlite, trace)
  const auth = new StubAuth(trace)
  const email = new RecordingEmail()
  const background = new CollectingBackground()
  const clock = new FixedClock(1_800_000_000_000)
  const logger = new AppLogger('error', {}, () => undefined)
  const outbox = new EmailOutbox(database, email, clock, logger, { ...outboxOptions, ...options }, (task) => background.schedule(task), () => 0.5)
  const dispatch = outbox.dispatchAfterCommit.bind(outbox)
  outbox.dispatchAfterCommit = (ids) => {
    trace.push('dispatch')
    dispatch(ids)
  }
  const authorization = new AuthorizationService(new SessionService(auth), new PermissionService(auth))
  const orchestrator = new LifecycleOrchestrator(database, authorization, outbox, logger, new NoopMonitoring(), background)
  return {
    trace,
    sqlite,
    database,
    auth,
    email,
    outbox,
    background,
    clock,
    orchestrator,
    raw: (body) => ({ params: {}, query: {}, headers: new Headers(), body, bodyError: null }),
    meta: { requestId: 'req-test-0001', method: 'POST', path: '/ledger', receivedAt: clock.now() },
    async count(table) {
      const result = await sqlite.query<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table}`)
      return Number(result.rows[0]?.total ?? 0)
    },
    close: () => sqlite.close()
  }
}
