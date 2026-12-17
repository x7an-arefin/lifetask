import { DatabaseProvider, type DatabaseHealth, type QueryResult, type SqlExecutor, type SqlValue, type TransactionWork } from '../../core/ports/database.js'
import { errorMessage } from '../../core/errors/app-error.js'
import type { D1DatabaseLike, D1PreparedStatementLike } from '../../core/runtime/bindings.js'
import { isReadStatement } from './retrying.js'

function bindValue(value: SqlValue): unknown {
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'bigint') return Number(value)
  return value
}

export class D1Database extends DatabaseProvider {
  readonly name = 'd1'
  readonly dialect = 'sqlite' as const
  readonly interactiveTransactions = false

  constructor(private readonly binding: D1DatabaseLike) {
    super()
  }

  private prepare(sql: string, params: readonly SqlValue[]): D1PreparedStatementLike {
    const statement = this.binding.prepare(sql)
    return params.length > 0 ? statement.bind(...params.map(bindValue)) : statement
  }

  async query<T = Record<string, unknown>>(sql: string, params: readonly SqlValue[] = []): Promise<QueryResult<T>> {
    const statement = this.prepare(sql, params)
    if (isReadStatement(sql)) {
      const result = await statement.all<T>()
      const rows = result.results ?? []
      return { rows, rowCount: rows.length }
    }
    const result = await statement.run()
    return { rows: [], rowCount: result.meta?.changes ?? 0 }
  }

  async transaction<T>(work: TransactionWork<T>): Promise<T> {
    const queued: D1PreparedStatementLike[] = []
    const tx: SqlExecutor = {
      dialect: 'sqlite',
      query: async <R>(sql: string, params: readonly SqlValue[] = []): Promise<QueryResult<R>> => {
        if (isReadStatement(sql)) return this.query<R>(sql, params)
        queued.push(this.prepare(sql, params))
        return { rows: [], rowCount: -1 }
      }
    }
    const result = await work(tx, 1)
    if (queued.length > 0) await this.binding.batch(queued)
    return result
  }

  isRetryable(error: unknown): boolean {
    return /D1_ERROR.*(overloaded|reset|Network connection lost)|storage operation exceeded timeout/i.test(errorMessage(error))
  }

  isUniqueViolation(error: unknown): boolean {
    return /UNIQUE constraint failed/i.test(errorMessage(error))
  }

  async health(): Promise<DatabaseHealth> {
    const started = Date.now()
    try {
      await this.query('SELECT 1 AS ok')
      return { state: 'connected', latencyMs: Date.now() - started, detail: 'd1 binding' }
    } catch (error) {
      return { state: 'unavailable', latencyMs: null, detail: errorMessage(error) }
    }
  }

  async close(): Promise<void> {
    return undefined
  }

  authDatabase(): unknown {
    return this.binding
  }
}
