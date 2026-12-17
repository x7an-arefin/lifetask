import { AppError } from '../errors/app-error.js'

export type SqlDialect = 'sqlite' | 'postgres' | 'mysql'
export type SqlValue = string | number | bigint | boolean | null | Uint8Array

export interface QueryResult<T> {
  rows: T[]
  rowCount: number
}

export interface SqlExecutor {
  readonly dialect: SqlDialect
  query<T = Record<string, unknown>>(sql: string, params?: readonly SqlValue[]): Promise<QueryResult<T>>
}

export type DatabaseHealthState = 'connected' | 'degraded' | 'unavailable' | 'misconfigured'

export interface DatabaseHealth {
  state: DatabaseHealthState
  latencyMs: number | null
  detail: string
}

export type TransactionWork<T> = (tx: SqlExecutor, attempt: number) => Promise<T>

const readStatement = /^\s*(select|with|explain|show)\b/i
const writeKeyword = /(?:^|[^\w$])(insert|update|delete|merge|replace|upsert|into|truncate|alter|create|drop|grant|revoke|vacuum|reindex|attach|pragma|call|set|copy)(?:$|[^\w$])/i
const quoted = /'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|\[[^\]]*\]/g
const leadingComments = /^(?:\s*(?:--[^\n]*\n|\/\*[\s\S]*?\*\/))*/

export class ReadOnlyExecutor implements SqlExecutor {
  constructor(private readonly inner: SqlExecutor) {}

  get dialect(): SqlDialect {
    return this.inner.dialect
  }

  query<T = Record<string, unknown>>(sql: string, params?: readonly SqlValue[]): Promise<QueryResult<T>> {
    if (!isReadStatement(sql)) {
      return Promise.reject(new AppError('READ_ONLY_VIOLATION', 'A write statement was attempted through a read-only executor'))
    }
    return this.inner.query<T>(sql, params)
  }
}

export function isReadStatement(sql: string): boolean {
  const statement = sql.replace(leadingComments, '').replace(quoted, "''").trim()
  if (!readStatement.test(statement)) return false
  return !writeKeyword.test(statement)
}

export abstract class DatabaseProvider implements SqlExecutor {
  abstract readonly name: string
  abstract readonly dialect: SqlDialect
  abstract readonly interactiveTransactions: boolean
  abstract query<T = Record<string, unknown>>(sql: string, params?: readonly SqlValue[]): Promise<QueryResult<T>>
  abstract transaction<T>(work: TransactionWork<T>): Promise<T>
  abstract isRetryable(error: unknown): boolean
  abstract isUniqueViolation(error: unknown): boolean
  abstract health(): Promise<DatabaseHealth>
  abstract close(): Promise<void>
  abstract authDatabase(): unknown

  reader(): SqlExecutor {
    return new ReadOnlyExecutor(this)
  }
}

export function toPositional(sql: string): string {
  let index = 0
  return sql.replace(/\?/g, () => {
    index += 1
    return `$${index}`
  })
}
