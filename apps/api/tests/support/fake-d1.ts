import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import type { D1DatabaseLike, D1PreparedStatementLike, D1ResultLike } from '../../src/core/runtime/bindings.js'

export function createFakeD1(): { binding: D1DatabaseLike; raw: DatabaseSync; batches: number[] } {
  const raw = new DatabaseSync(':memory:')
  const batches: number[] = []

  const statement = (sql: string, values: SQLInputValue[] = []): D1PreparedStatementLike & { execute(): D1ResultLike } => {
    const execute = (): D1ResultLike => {
      const prepared = raw.prepare(sql)
      if (/^\s*(select|with|pragma)\b/i.test(sql)) return { success: true, results: prepared.all(...values) as Record<string, unknown>[] }
      const info = prepared.run(...values)
      return { success: true, results: [], meta: { changes: Number(info.changes) } }
    }
    return {
      bind: (...next: unknown[]) => statement(sql, next as SQLInputValue[]),
      all: async <T>() => execute() as D1ResultLike<T>,
      run: async <T>() => execute() as D1ResultLike<T>,
      execute
    }
  }

  const binding: D1DatabaseLike = {
    prepare: (sql) => statement(sql),
    async batch<T>(statements: D1PreparedStatementLike[]) {
      batches.push(statements.length)
      raw.exec('BEGIN')
      try {
        const results = statements.map((entry) => (entry as ReturnType<typeof statement>).execute())
        raw.exec('COMMIT')
        return results as D1ResultLike<T>[]
      } catch (error) {
        raw.exec('ROLLBACK')
        throw error
      }
    }
  }
  return { binding, raw, batches }
}
