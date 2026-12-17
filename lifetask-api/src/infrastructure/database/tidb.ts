import mysql from 'mysql2/promise'
import { DatabaseProvider, type DatabaseHealth, type QueryResult, type SqlExecutor, type SqlValue, type TransactionWork } from '../../core/ports/database.js'
import { errorMessage } from '../../core/errors/app-error.js'
import { defaultTransactionRetry, errorField, runWithRetry, type TransactionRetryOptions } from './retrying.js'

export interface MysqlConnectionLike {
  query(sql: string, params?: unknown[]): Promise<[unknown, unknown]>
  release(): void
}

export interface MysqlPoolLike {
  getConnection(): Promise<MysqlConnectionLike>
  end(): Promise<void>
}

export function createTidbPool(url: string, max: number): MysqlPoolLike {
  const parsed = new URL(url)
  const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  return mysql.createPool({
    uri: url,
    connectionLimit: max,
    waitForConnections: true,
    supportBigNumbers: true,
    timezone: 'Z',
    ...(local ? {} : { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } })
  }) as unknown as MysqlPoolLike
}

const retryableErrors = new Set([1205, 1213, 8022, 8028, 9007])
const misconfiguredErrors = new Set([1044, 1045, 1049])

export function normalizeMysqlResult<T>(payload: unknown): QueryResult<T> {
  if (Array.isArray(payload)) return { rows: payload as T[], rowCount: payload.length }
  const affected = errorField(payload, 'affectedRows')
  return { rows: [], rowCount: typeof affected === 'number' ? affected : 0 }
}

export class TidbDatabase extends DatabaseProvider {
  readonly name = 'tidb'
  readonly dialect = 'mysql' as const
  readonly interactiveTransactions = true

  private closing: Promise<void> | null = null

  constructor(
    private readonly pool: MysqlPoolLike,
    private readonly retryOptions: TransactionRetryOptions = defaultTransactionRetry
  ) {
    super()
  }

  private static async run<T>(connection: MysqlConnectionLike, sql: string, params: readonly SqlValue[]): Promise<QueryResult<T>> {
    const [payload] = await connection.query(sql, [...params])
    return normalizeMysqlResult<T>(payload)
  }

  async query<T = Record<string, unknown>>(sql: string, params: readonly SqlValue[] = []): Promise<QueryResult<T>> {
    const connection = await this.pool.getConnection()
    try {
      return await TidbDatabase.run<T>(connection, sql, params)
    } finally {
      connection.release()
    }
  }

  transaction<T>(work: TransactionWork<T>): Promise<T> {
    return runWithRetry(
      this.retryOptions,
      (error) => this.isRetryable(error),
      async (attempt) => {
        const connection = await this.pool.getConnection()
        const tx: SqlExecutor = { dialect: 'mysql', query: (sql, params = []) => TidbDatabase.run(connection, sql, params) }
        try {
          await connection.query('START TRANSACTION')
          const result = await work(tx, attempt)
          await connection.query('COMMIT')
          return result
        } catch (error) {
          await connection.query('ROLLBACK').catch(() => undefined)
          throw error
        } finally {
          connection.release()
        }
      }
    )
  }

  isRetryable(error: unknown): boolean {
    const code = errorField(error, 'errno')
    return typeof code === 'number' && retryableErrors.has(code)
  }

  isUniqueViolation(error: unknown): boolean {
    return errorField(error, 'errno') === 1062
  }

  async health(): Promise<DatabaseHealth> {
    const started = Date.now()
    try {
      await this.query('SELECT 1 AS ok')
      const latencyMs = Date.now() - started
      return { state: latencyMs > 1000 ? 'degraded' : 'connected', latencyMs, detail: latencyMs > 1000 ? 'slow response' : 'ok' }
    } catch (error) {
      const code = errorField(error, 'errno')
      const misconfigured = typeof code === 'number' && misconfiguredErrors.has(code)
      return { state: misconfigured ? 'misconfigured' : 'unavailable', latencyMs: null, detail: misconfigured ? 'credentials or database rejected' : errorMessage(error) }
    }
  }

  close(): Promise<void> {
    this.closing ??= this.pool.end()
    return this.closing
  }

  authDatabase(): unknown {
    return this.pool
  }
}
