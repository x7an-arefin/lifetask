import pg from 'pg'
import { DatabaseProvider, toPositional, type DatabaseHealth, type QueryResult, type SqlExecutor, type SqlValue, type TransactionWork } from '../../core/ports/database.js'
import { errorMessage } from '../../core/errors/app-error.js'
import type { AppRuntime } from '../../core/runtime/bindings.js'
import { defaultTransactionRetry, errorField, runWithRetry, type TransactionRetryOptions } from './retrying.js'

export interface PgClientLike {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[]; rowCount: number | null }>
}

export interface PgLease {
  client: PgClientLike
  release(broken: boolean): Promise<void>
}

export interface PgConnector {
  acquire(): Promise<PgLease>
  close(): Promise<void>
  authHandle(): unknown
}

export interface PgPooledClient extends PgClientLike {
  release(destroy?: boolean): void
}

export interface PgPoolLike {
  connect(): Promise<PgPooledClient>
  end(): Promise<void>
}

export interface PgDriver {
  pool(max: number): PgPoolLike
  client(): Promise<PgPooledClient>
}

export function pgDriver(source: string | (() => string)): PgDriver {
  const connectionString = typeof source === 'string' ? (): string => source : source
  return {
    pool(max) {
      const pool = new pg.Pool({ connectionString: connectionString(), max, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 10_000 })
      pool.on('error', () => undefined)
      return pool
    },
    async client() {
      const client = new pg.Client({ connectionString: connectionString(), connectionTimeoutMillis: 10_000 })
      await client.connect()
      return {
        query: (sql, params) => client.query(sql, params),
        release() {
          client.end().catch(() => undefined)
        }
      }
    }
  }
}

async function lease(client: PgPooledClient): Promise<PgLease> {
  return {
    client,
    async release(broken) {
      client.release(broken)
    }
  }
}

export function poolConnector(connectionString: string, max: number): PgConnector {
  const pool = pgDriver(connectionString).pool(max)
  return {
    acquire: async () => lease(await pool.connect()),
    close: () => pool.end(),
    authHandle: () => pool
  }
}

export function requestScopedConnector(driver: PgDriver, max: number, runtime: Pick<AppRuntime, 'requestResource'>): PgConnector {
  const key = Symbol('cockroachdb.pool')
  const connect = (): Promise<PgPooledClient> => {
    const pool = runtime.requestResource(key, () => {
      const created = driver.pool(max)
      return { value: created, dispose: () => created.end() }
    })
    return pool === null ? driver.client() : pool.connect()
  }
  return {
    acquire: async () => lease(await connect()),
    async close() {
      return undefined
    },
    authHandle: () => ({ connect, end: async () => undefined, options: {} })
  }
}

const retryableStates = new Set(['40001', '40P01', '57P01', '08006', '08003'])
const misconfiguredStates = new Set(['28P01', '28000', '3D000', '42501'])

export class CockroachDatabase extends DatabaseProvider {
  readonly name = 'cockroachdb'
  readonly dialect = 'postgres' as const
  readonly interactiveTransactions = true
  private closing: Promise<void> | null = null

  constructor(
    private readonly connector: PgConnector,
    private readonly retryOptions: TransactionRetryOptions = defaultTransactionRetry
  ) {
    super()
  }

  private static async run<T>(client: PgClientLike, sql: string, params: readonly SqlValue[]): Promise<QueryResult<T>> {
    const result = await client.query(toPositional(sql), [...params])
    return { rows: result.rows as T[], rowCount: result.rowCount ?? result.rows.length }
  }

  async query<T = Record<string, unknown>>(sql: string, params: readonly SqlValue[] = []): Promise<QueryResult<T>> {
    const lease = await this.connector.acquire()
    let broken = false
    try {
      return await CockroachDatabase.run<T>(lease.client, sql, params)
    } catch (error) {
      broken = errorField(error, 'code') === undefined
      throw error
    } finally {
      await lease.release(broken)
    }
  }

  transaction<T>(work: TransactionWork<T>): Promise<T> {
    return runWithRetry(
      this.retryOptions,
      (error) => this.isRetryable(error),
      async (attempt) => {
        const lease = await this.connector.acquire()
        const tx: SqlExecutor = { dialect: 'postgres', query: (sql, params = []) => CockroachDatabase.run(lease.client, sql, params) }
        let broken = false
        try {
          await lease.client.query('BEGIN')
          const result = await work(tx, attempt)
          await lease.client.query('COMMIT')
          return result
        } catch (error) {
          await lease.client.query('ROLLBACK').catch(() => {
            broken = true
          })
          throw error
        } finally {
          await lease.release(broken)
        }
      }
    )
  }

  isRetryable(error: unknown): boolean {
    const code = errorField(error, 'code')
    return typeof code === 'string' && retryableStates.has(code)
  }

  isUniqueViolation(error: unknown): boolean {
    return errorField(error, 'code') === '23505'
  }

  async health(): Promise<DatabaseHealth> {
    const started = Date.now()
    try {
      await this.query('SELECT 1 AS ok')
      const latencyMs = Date.now() - started
      return { state: latencyMs > 1000 ? 'degraded' : 'connected', latencyMs, detail: latencyMs > 1000 ? 'slow response' : 'ok' }
    } catch (error) {
      const code = errorField(error, 'code')
      const misconfigured = typeof code === 'string' && misconfiguredStates.has(code)
      return { state: misconfigured ? 'misconfigured' : 'unavailable', latencyMs: null, detail: misconfigured ? 'credentials or database rejected' : errorMessage(error) }
    }
  }

  close(): Promise<void> {
    this.closing ??= this.connector.close()
    return this.closing
  }

  authDatabase(): unknown {
    return this.connector.authHandle()
  }
}
