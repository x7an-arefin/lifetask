import {
  MysqlAdapter,
  MysqlIntrospector,
  MysqlQueryCompiler,
  type CompiledQuery,
  type DatabaseConnection,
  type DatabaseIntrospector,
  type Dialect,
  type DialectAdapter,
  type Driver,
  type Kysely,
  type QueryCompiler,
  type QueryResult
} from 'kysely'
import { AppError } from '../../core/errors/app-error.js'
import type { ServerlessConnection, ServerlessDecoders, ServerlessTransaction } from './tidb-serverless.js'

interface ServerlessFullResult {
  rows: unknown[] | null
  rowsAffected: number | null
  lastInsertId: string | null
}

const toDate = (raw: string): Date => new Date(`${raw.replace(' ', 'T')}Z`)

const toNumber = (raw: string): number | string => {
  const parsed = Number(raw)
  return Number.isSafeInteger(parsed) ? parsed : raw
}

export const serverlessAuthDecoders: ServerlessDecoders = {
  DATETIME: toDate,
  TIMESTAMP: toDate,
  BIGINT: toNumber,
  'UNSIGNED BIGINT': toNumber
}

class ServerlessDialectConnection implements DatabaseConnection {
  private transaction: ServerlessTransaction | null = null

  constructor(private readonly connection: ServerlessConnection) {}

  async executeQuery<R>(compiled: CompiledQuery): Promise<QueryResult<R>> {
    const executor = this.transaction ?? this.connection
    const result = (await executor.execute(compiled.sql, [...compiled.parameters], { fullResult: true, decoders: serverlessAuthDecoders })) as ServerlessFullResult
    const inserted = result.lastInsertId !== null && result.lastInsertId !== '' && result.lastInsertId !== '0' ? BigInt(result.lastInsertId) : null
    return {
      rows: (result.rows ?? []) as R[],
      ...(result.rowsAffected === null ? {} : { numAffectedRows: BigInt(result.rowsAffected) }),
      ...(inserted === null ? {} : { insertId: inserted })
    }
  }

  streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new AppError('NOT_SUPPORTED', 'The TiDB serverless driver does not stream results')
  }

  async begin(): Promise<void> {
    if (this.transaction !== null) throw new AppError('INTERNAL_ERROR', 'A transaction is already open on this connection')
    this.transaction = await this.connection.begin()
  }

  async finish(action: 'commit' | 'rollback'): Promise<void> {
    const transaction = this.transaction
    if (transaction === null) throw new AppError('INTERNAL_ERROR', `There is no transaction to ${action}`)
    this.transaction = null
    await transaction[action]()
  }
}

class ServerlessDialectDriver implements Driver {
  constructor(private readonly connection: ServerlessConnection) {}

  async init(): Promise<void> {
    return undefined
  }

  async acquireConnection(): Promise<DatabaseConnection> {
    return new ServerlessDialectConnection(this.connection)
  }

  beginTransaction(connection: DatabaseConnection): Promise<void> {
    return (connection as ServerlessDialectConnection).begin()
  }

  commitTransaction(connection: DatabaseConnection): Promise<void> {
    return (connection as ServerlessDialectConnection).finish('commit')
  }

  rollbackTransaction(connection: DatabaseConnection): Promise<void> {
    return (connection as ServerlessDialectConnection).finish('rollback')
  }

  async releaseConnection(): Promise<void> {
    return undefined
  }

  async destroy(): Promise<void> {
    return undefined
  }
}

export class TidbServerlessDialect implements Dialect {
  constructor(private readonly connection: ServerlessConnection) {}

  createDriver(): Driver {
    return new ServerlessDialectDriver(this.connection)
  }

  createQueryCompiler(): QueryCompiler {
    return new MysqlQueryCompiler()
  }

  createAdapter(): DialectAdapter {
    return new MysqlAdapter()
  }

  createIntrospector(db: Kysely<unknown>): DatabaseIntrospector {
    return new MysqlIntrospector(db)
  }
}
