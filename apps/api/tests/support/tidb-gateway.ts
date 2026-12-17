import { randomUUID } from 'node:crypto'
import mysql, { type FieldPacket, type PoolConnection, type ResultSetHeader } from 'mysql2/promise'
import type { ServerlessFetch } from '../../src/infrastructure/database/tidb-serverless.js'

const integerTypes: Record<number, string> = { 1: 'TINYINT', 2: 'SMALLINT', 3: 'INT', 8: 'BIGINT', 9: 'MEDIUMINT' }
const plainTypes: Record<number, string> = { 0: 'DECIMAL', 4: 'FLOAT', 5: 'DOUBLE', 7: 'TIMESTAMP', 10: 'DATE', 11: 'TIME', 12: 'DATETIME', 13: 'YEAR', 16: 'BIT', 245: 'JSON', 246: 'DECIMAL' }
const textTypes: Record<number, [string, string]> = { 15: ['VARCHAR', 'VARBINARY'], 249: ['TINYTEXT', 'TINYBLOB'], 250: ['MEDIUMTEXT', 'MEDIUMBLOB'], 251: ['LONGTEXT', 'LONGBLOB'], 252: ['TEXT', 'BLOB'], 253: ['VARCHAR', 'VARBINARY'], 254: ['CHAR', 'BINARY'] }
const binaryCharset = 63
const notNullFlag = 1
const unsignedFlag = 32

function typeName(field: FieldPacket): string {
  const code = field.columnType ?? 253
  const flags = typeof field.flags === 'number' ? field.flags : 0
  const integer = integerTypes[code]
  if (integer !== undefined) return (flags & unsignedFlag) === 0 ? integer : `UNSIGNED ${integer}`
  const text = textTypes[code]
  if (text !== undefined) return field.characterSet === binaryCharset ? text[1] : text[0]
  return plainTypes[code] ?? 'VARCHAR'
}

export interface TidbGateway {
  fetch: ServerlessFetch
  statements: string[]
  close(): Promise<void>
}

export function createTidbGateway(url: string): TidbGateway {
  const pool = mysql.createPool({ uri: url, connectionLimit: 4, flags: ['-FOUND_ROWS'], supportBigNumbers: true, bigNumberStrings: true, timezone: 'Z' })
  const transactions = new Map<string, PoolConnection>()
  const statements: string[] = []
  const expectedDatabase = decodeURIComponent(new URL(url).pathname.slice(1))

  const run = async (executor: { query: PoolConnection['query'] }, text: string): Promise<Record<string, unknown>> => {
    const [result, fields] = await executor.query({
      sql: text,
      rowsAsArray: true,
      typeCast: (field) => field.string()
    })
    if (Array.isArray(result)) {
      const columns = (fields ?? []) as FieldPacket[]
      return {
        types: columns.map((field) => ({ name: field.name, type: typeName(field), nullable: ((typeof field.flags === 'number' ? field.flags : 0) & notNullFlag) === 0 })),
        rows: result,
        rowsAffected: 0,
        sLastInsertID: '0'
      }
    }
    const header = result as ResultSetHeader
    return { types: [], rows: [], rowsAffected: header.affectedRows, sLastInsertID: String(header.insertId) }
  }

  const answer = (status: number, payload: unknown, session: string): Response =>
    new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json', 'TiDB-Session': session } })

  return {
    statements,
    async fetch(input, init) {
      const target = new URL(input)
      const headers = init?.headers ?? {}
      const text = (JSON.parse(init?.body ?? '{}') as { query?: string }).query ?? ''
      if (target.pathname !== '/v1beta/sql' || init?.method !== 'POST') return answer(404, { message: 'unknown gateway route' }, '')
      if (!String(headers['Authorization'] ?? '').startsWith('Basic ')) return answer(401, { message: 'missing credentials' }, '')
      if (headers['TiDB-Database'] !== expectedDatabase) return answer(400, { message: `unexpected database ${String(headers['TiDB-Database'])}` }, '')
      statements.push(text)
      const command = text.trim().toUpperCase()
      let session = headers['TiDB-Session'] === undefined || headers['TiDB-Session'] === '' ? randomUUID() : headers['TiDB-Session']
      try {
        if (command === 'BEGIN') {
          const connection = await pool.getConnection()
          session = randomUUID()
          transactions.set(session, connection)
          return answer(200, await run(connection, 'BEGIN'), session)
        }
        const transaction = transactions.get(session)
        if (transaction === undefined) return answer(200, await run(pool, text), session)
        try {
          return answer(200, await run(transaction, text), session)
        } finally {
          if (command === 'COMMIT' || command === 'ROLLBACK') {
            transactions.delete(session)
            transaction.release()
          }
        }
      } catch (error) {
        const failure = error as { errno?: number; sqlMessage?: string; message?: string }
        return answer(400, { message: failure.sqlMessage ?? failure.message ?? 'query failed', code: String(failure.errno ?? 'UNKNOWN') }, session)
      }
    },
    async close() {
      for (const connection of transactions.values()) connection.release()
      transactions.clear()
      await pool.end()
    }
  }
}
