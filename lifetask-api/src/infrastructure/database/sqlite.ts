import { AsyncLocalStorage } from 'node:async_hooks'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { DatabaseProvider, type DatabaseHealth, type QueryResult, type SqlExecutor, type SqlValue, type TransactionWork } from '../../core/ports/database.js'
import { errorMessage } from '../../core/errors/app-error.js'
import { errorField, isReadStatement } from './retrying.js'

class Mutex {
  private tail: Promise<unknown> = Promise.resolve()

  run<T>(work: () => Promise<T>): Promise<T> {
    const next = this.tail.then(work, work)
    this.tail = next.then(
      () => undefined,
      () => undefined
    )
    return next
  }
}

function bind(value: SqlValue): SQLInputValue {
  return typeof value === 'boolean' ? (value ? 1 : 0) : value
}

export class SqliteDatabase extends DatabaseProvider {
  readonly name = 'sqlite'
  readonly dialect = 'sqlite' as const
  readonly interactiveTransactions = true
  private readonly connection: DatabaseSync
  private readonly authConnection: DatabaseSync
  private readonly lock = new Mutex()
  private readonly scope = new AsyncLocalStorage<SqlExecutor>()
  private closed = false

  constructor(private readonly path: string) {
    super()
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
    this.connection = new DatabaseSync(path)
    this.connection.exec('PRAGMA foreign_keys = ON')
    if (path === ':memory:') {
      this.authConnection = this.connection
    } else {
      this.connection.exec('PRAGMA journal_mode = WAL')
      this.connection.exec('PRAGMA busy_timeout = 5000')
      this.authConnection = new DatabaseSync(path)
      this.authConnection.exec('PRAGMA busy_timeout = 5000')
    }
  }

  private execute<T>(sql: string, params: readonly SqlValue[]): QueryResult<T> {
    const statement = this.connection.prepare(sql)
    const values = params.map(bind)
    if (isReadStatement(sql)) {
      const rows = statement.all(...values) as T[]
      return { rows, rowCount: rows.length }
    }
    const info = statement.run(...values)
    return { rows: [], rowCount: Number(info.changes) }
  }

  query<T = Record<string, unknown>>(sql: string, params: readonly SqlValue[] = []): Promise<QueryResult<T>> {
    const active = this.scope.getStore()
    if (active) return active.query<T>(sql, params)
    return this.lock.run(async () => this.execute<T>(sql, params))
  }

  exec(sql: string): Promise<void> {
    return this.lock.run(async () => {
      this.connection.exec(sql)
    })
  }

  transaction<T>(work: TransactionWork<T>): Promise<T> {
    return this.lock.run(async () => {
      this.connection.exec('BEGIN IMMEDIATE')
      const tx: SqlExecutor = {
        dialect: 'sqlite',
        query: async <R>(sql: string, params: readonly SqlValue[] = []) => this.execute<R>(sql, params)
      }
      try {
        const result = await this.scope.run(tx, () => work(tx, 1))
        this.connection.exec('COMMIT')
        return result
      } catch (error) {
        this.connection.exec('ROLLBACK')
        throw error
      }
    })
  }

  isRetryable(error: unknown): boolean {
    return errorField(error, 'errcode') === 5 || /SQLITE_BUSY|database is locked/i.test(errorMessage(error))
  }

  isUniqueViolation(error: unknown): boolean {
    const code = errorField(error, 'errcode')
    return code === 2067 || code === 1555 || /UNIQUE constraint failed/i.test(errorMessage(error))
  }

  async health(): Promise<DatabaseHealth> {
    const started = Date.now()
    try {
      await this.query('SELECT 1 AS ok')
      return { state: 'connected', latencyMs: Date.now() - started, detail: this.path === ':memory:' ? 'in-memory sqlite' : 'sqlite file' }
    } catch (error) {
      return { state: 'unavailable', latencyMs: null, detail: errorMessage(error) }
    }
  }

  async close(): Promise<void> {
    if (this.closed) return
    this.closed = true
    if (this.authConnection !== this.connection) this.authConnection.close()
    this.connection.close()
  }

  authDatabase(): DatabaseSync {
    return this.authConnection
  }
}
