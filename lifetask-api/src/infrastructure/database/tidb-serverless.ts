import { connect } from '@tidbcloud/serverless'
import { DatabaseProvider, type DatabaseHealth, type QueryResult, type SqlExecutor, type SqlValue, type TransactionWork } from '../../core/ports/database.js'
import { errorMessage } from '../../core/errors/app-error.js'
import { defaultTransactionRetry, errorField, runWithRetry, type TransactionRetryOptions } from './retrying.js'
import { TidbServerlessDialect } from './tidb-serverless-dialect.js'

interface ServerlessResult {
  rows: unknown[] | null
  rowsAffected: number | null
}

export type ServerlessDecoders = Record<string, (raw: string) => unknown>

export interface ServerlessExecutor {
  execute(sql: string, params: unknown[], options: { fullResult: true; decoders?: ServerlessDecoders }): Promise<unknown>
}

export interface ServerlessTransaction extends ServerlessExecutor {
  commit(): Promise<unknown>
  rollback(): Promise<unknown>
}

export interface ServerlessConnection extends ServerlessExecutor {
  begin(): Promise<ServerlessTransaction>
}

export type ServerlessFetch = (input: string, init?: { method: string; headers: Record<string, string>; body: string }) => Promise<Response>

export function createServerlessConnection(url: string, fetcher?: ServerlessFetch): ServerlessConnection {
  return connect({ url, ...(fetcher === undefined ? {} : { fetch: fetcher }) }) as unknown as ServerlessConnection
}

const retryableCodes = /(1205|1213|8022|8028|9007)/

export class TidbServerlessDatabase extends DatabaseProvider {
  readonly name = 'tidb-serverless'
  readonly dialect = 'mysql' as const
  readonly interactiveTransactions = true

  constructor(
    private readonly connection: ServerlessConnection,
    private readonly retryOptions: TransactionRetryOptions = defaultTransactionRetry
  ) {
    super()
  }

  private static async run<T>(executor: ServerlessExecutor, sql: string, params: readonly SqlValue[]): Promise<QueryResult<T>> {
    const result = (await executor.execute(sql, [...params], { fullResult: true })) as ServerlessResult
    const rows = (result.rows ?? []) as T[]
    return { rows, rowCount: result.rowsAffected ?? rows.length }
  }

  query<T = Record<string, unknown>>(sql: string, params: readonly SqlValue[] = []): Promise<QueryResult<T>> {
    return TidbServerlessDatabase.run<T>(this.connection, sql, params)
  }

  transaction<T>(work: TransactionWork<T>): Promise<T> {
    return runWithRetry(
      this.retryOptions,
      (error) => this.isRetryable(error),
      async (attempt) => {
        const handle = await this.connection.begin()
        const tx: SqlExecutor = { dialect: 'mysql', query: (sql, params = []) => TidbServerlessDatabase.run(handle, sql, params) }
        try {
          const result = await work(tx, attempt)
          await handle.commit()
          return result
        } catch (error) {
          await handle.rollback().catch(() => undefined)
          throw error
        }
      }
    )
  }

  private static code(error: unknown): string {
    const details = errorField(error, 'details')
    const code = errorField(details, 'code')
    return `${typeof code === 'string' ? code : ''} ${errorMessage(error)}`
  }

  isRetryable(error: unknown): boolean {
    return retryableCodes.test(TidbServerlessDatabase.code(error))
  }

  isUniqueViolation(error: unknown): boolean {
    return /1062|Duplicate entry/.test(TidbServerlessDatabase.code(error))
  }

  async health(): Promise<DatabaseHealth> {
    const started = Date.now()
    try {
      await this.query('SELECT 1 AS ok')
      const latencyMs = Date.now() - started
      return { state: latencyMs > 1500 ? 'degraded' : 'connected', latencyMs, detail: latencyMs > 1500 ? 'slow response' : 'ok' }
    } catch (error) {
      const status = errorField(error, 'status')
      const misconfigured = status === 401 || status === 403
      return { state: misconfigured ? 'misconfigured' : 'unavailable', latencyMs: null, detail: misconfigured ? 'credentials rejected' : errorMessage(error) }
    }
  }

  async close(): Promise<void> {
    return undefined
  }

  authDatabase(): unknown {
    return { dialect: new TidbServerlessDialect(this.connection), type: 'mysql', transaction: true }
  }
}
