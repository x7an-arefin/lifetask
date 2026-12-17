import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CompiledQuery, Kysely, PostgresDialect, sql, type Dialect } from 'kysely'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadEnv } from '../../src/core/config/env.js'
import { DatabaseProvider, toPositional } from '../../src/core/ports/database.js'
import { CockroachDatabase, requestScopedConnector, type PgClientLike, type PgConnector, type PgDriver, type PgPooledClient } from '../../src/infrastructure/database/cockroachdb.js'
import { D1Database } from '../../src/infrastructure/database/d1.js'
import { SqliteDatabase } from '../../src/infrastructure/database/sqlite.js'
import { serverlessAuthDecoders, TidbServerlessDialect } from '../../src/infrastructure/database/tidb-serverless-dialect.js'
import { createServerlessConnection, TidbServerlessDatabase, type ServerlessConnection, type ServerlessDecoders } from '../../src/infrastructure/database/tidb-serverless.js'
import { TidbDatabase, type MysqlPoolLike } from '../../src/infrastructure/database/tidb.js'
import { workerCockroachConnector, workerPlatform } from '../../src/infrastructure/worker-platform.js'
import { workerRuntime, type WorkerContext } from '../../src/infrastructure/worker-runtime.js'
import { createFakeD1 } from '../support/fake-d1.js'
import { baseEnv } from '../support/harness.js'

const fastRetry = { maxRetries: 2, backoff: { baseMs: 1, maxMs: 2, jitter: 0 }, wait: async () => undefined }
const ddl = 'CREATE TABLE items (id TEXT PRIMARY KEY, label TEXT NOT NULL)'

const contractTargets: Array<[string, () => Promise<DatabaseProvider>]> = [
  [
    'sqlite',
    async () => {
      const database = new SqliteDatabase(':memory:')
      await database.exec(ddl)
      return database
    }
  ],
  [
    'd1 (binding emulated on node:sqlite)',
    async () => {
      const fake = createFakeD1()
      fake.raw.exec(ddl)
      return new D1Database(fake.binding)
    }
  ]
]

describe.each(contractTargets)('database provider contract: %s', (_name, create) => {
  let database: DatabaseProvider

  afterEach(async () => {
    await database.close()
  })

  it('executes parameterised statements and reports affected rows', async () => {
    database = await create()
    const inserted = await database.query('INSERT INTO items (id, label) VALUES (?, ?)', ['a', "o'brien; DROP TABLE items"])
    expect(inserted.rowCount).toBe(1)
    const rows = await database.query<{ id: string; label: string }>('SELECT id, label FROM items WHERE id = ?', ['a'])
    expect(rows.rows).toEqual([{ id: 'a', label: "o'brien; DROP TABLE items" }])
    expect((await database.query('UPDATE items SET label = ? WHERE id = ?', ['x', 'missing'])).rowCount).toBe(0)
  })

  it('commits every write of a successful transaction', async () => {
    database = await create()
    const result = await database.transaction(async (tx) => {
      await tx.query('INSERT INTO items (id, label) VALUES (?, ?)', ['a', 'one'])
      await tx.query('INSERT INTO items (id, label) VALUES (?, ?)', ['b', 'two'])
      return 'done'
    })
    expect(result).toBe('done')
    expect((await database.query('SELECT id FROM items')).rows).toHaveLength(2)
  })

  it('discards every write when the transaction work throws', async () => {
    database = await create()
    await expect(
      database.transaction(async (tx) => {
        await tx.query('INSERT INTO items (id, label) VALUES (?, ?)', ['a', 'one'])
        throw new Error('abort')
      })
    ).rejects.toThrowError('abort')
    expect((await database.query('SELECT id FROM items')).rows).toHaveLength(0)
  })

  it('rolls back atomically when a later statement violates a constraint', async () => {
    database = await create()
    await database.query('INSERT INTO items (id, label) VALUES (?, ?)', ['dup', 'seed'])
    const failure = await database
      .transaction(async (tx) => {
        await tx.query('INSERT INTO items (id, label) VALUES (?, ?)', ['fresh', 'new'])
        await tx.query('INSERT INTO items (id, label) VALUES (?, ?)', ['dup', 'again'])
      })
      .catch((error: unknown) => error)
    expect(database.isUniqueViolation(failure)).toBe(true)
    expect((await database.query('SELECT id FROM items')).rows).toEqual([{ id: 'dup' }])
  })

  it('refuses writes through the read-only executor and reports health', async () => {
    database = await create()
    await expect(database.reader().query('DELETE FROM items')).rejects.toMatchObject({ code: 'READ_ONLY_VIOLATION' })
    await expect(database.reader().query('WITH gone AS (SELECT 1) DELETE FROM items RETURNING id')).rejects.toMatchObject({ code: 'READ_ONLY_VIOLATION' })
    await expect(database.reader().query('/* audit */ UPDATE items SET label = ?', ['x'])).rejects.toMatchObject({ code: 'READ_ONLY_VIOLATION' })
    await database.reader().query("SELECT '); DELETE FROM items; --' AS text")
    expect((await database.reader().query('SELECT COUNT(*) AS total FROM items')).rows).toHaveLength(1)
    expect((await database.health()).state).toBe('connected')
  })
})

describe('sqlite adapter', () => {
  it('serialises concurrent transactions and supports nested provider queries', async () => {
    const database = new SqliteDatabase(':memory:')
    await database.exec('CREATE TABLE counter (id TEXT PRIMARY KEY, value INTEGER NOT NULL)')
    await database.query('INSERT INTO counter (id, value) VALUES (?, ?)', ['c', 0])
    await Promise.all(
      Array.from({ length: 20 }, () =>
        database.transaction(async (tx) => {
          const current = await tx.query<{ value: number }>('SELECT value FROM counter WHERE id = ?', ['c'])
          await Promise.resolve()
          await database.query('UPDATE counter SET value = ? WHERE id = ?', [Number(current.rows[0]?.value) + 1, 'c'])
        })
      )
    )
    expect((await database.query<{ value: number }>('SELECT value FROM counter')).rows[0]?.value).toBe(20)
    await database.close()
  })

  it('creates the directory of a file database and persists rows across connections', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'sqlite-adapter-'))
    const path = join(directory, 'nested', 'data', 'app.sqlite')
    try {
      const first = new SqliteDatabase(path)
      await first.exec(ddl)
      await first.query('INSERT INTO items (id, label) VALUES (?, ?)', ['1', 'kept'])
      await first.close()
      const second = new SqliteDatabase(path)
      expect((await second.query<{ label: string }>('SELECT label FROM items')).rows).toEqual([{ label: 'kept' }])
      await second.close()
      await expect(second.close()).resolves.toBeUndefined()
      await expect(first.close()).resolves.toBeUndefined()
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})

describe('d1 adapter', () => {
  it('queues transactional writes into one atomic batch', async () => {
    const fake = createFakeD1()
    fake.raw.exec(ddl)
    const database = new D1Database(fake.binding)
    expect(database.interactiveTransactions).toBe(false)
    await database.transaction(async (tx) => {
      const queued = await tx.query('INSERT INTO items (id, label) VALUES (?, ?)', ['a', 'one'])
      expect(queued.rowCount).toBe(-1)
      expect((await tx.query('SELECT id FROM items')).rows).toHaveLength(0)
      await tx.query('INSERT INTO items (id, label) VALUES (?, ?)', ['b', 'two'])
    })
    expect(fake.batches).toEqual([2])
    await database.transaction(async (tx) => {
      await tx.query('SELECT id FROM items')
    })
    expect(fake.batches).toEqual([2])
  })
})

function sqlError(fields: Record<string, unknown>): Error {
  return Object.assign(new Error('driver error'), fields)
}

describe('cockroachdb adapter', () => {
  function connector(script: (sql: string, params: unknown[]) => { rows: unknown[]; rowCount: number | null }): { connector: PgConnector; log: string[]; released: boolean[] } {
    const log: string[] = []
    const released: boolean[] = []
    const client: PgClientLike = {
      async query(sql, params = []) {
        log.push(sql)
        return script(sql, params)
      }
    }
    return {
      log,
      released,
      connector: {
        acquire: async () => ({ client, release: async (broken) => void released.push(broken) }),
        close: async () => {
          log.push('pool closed')
        },
        authHandle: () => 'pool'
      }
    }
  }

  it('converts placeholders and wraps work in BEGIN and COMMIT', async () => {
    expect(toPositional('SELECT * FROM t WHERE a = ? AND b = ? LIMIT ?')).toBe('SELECT * FROM t WHERE a = $1 AND b = $2 LIMIT $3')
    const fake = connector(() => ({ rows: [{ ok: 1 }], rowCount: 1 }))
    const database = new CockroachDatabase(fake.connector, fastRetry)
    await database.transaction(async (tx) => {
      await tx.query('UPDATE t SET a = ? WHERE id = ?', [1, 'x'])
    })
    expect(fake.log).toEqual(['BEGIN', 'UPDATE t SET a = $1 WHERE id = $2', 'COMMIT'])
    expect(fake.released).toEqual([false])
    expect(database.dialect).toBe('postgres')
    await database.close()
    await database.close()
    expect(fake.log.filter((entry) => entry === 'pool closed')).toHaveLength(1)
  })

  it('retries serialization failures (SQLSTATE 40001) and rolls back each failed attempt', async () => {
    let failures = 2
    const attempts: number[] = []
    const fake = connector((sql) => {
      if (sql === 'COMMIT' && failures > 0) {
        failures -= 1
        throw sqlError({ code: '40001' })
      }
      return { rows: [], rowCount: 0 }
    })
    const database = new CockroachDatabase(fake.connector, fastRetry)
    await database.transaction(async (_tx, attempt) => {
      attempts.push(attempt)
    })
    expect(attempts).toEqual([1, 2, 3])
    expect(fake.log.filter((sql) => sql === 'ROLLBACK')).toHaveLength(2)
    expect(fake.released).toHaveLength(3)
  })

  it('gives up after the retry budget and never retries other errors', async () => {
    const always = connector((sql) => {
      if (sql === 'COMMIT') throw sqlError({ code: '40001' })
      return { rows: [], rowCount: 0 }
    })
    const database = new CockroachDatabase(always.connector, fastRetry)
    await expect(database.transaction(async () => undefined)).rejects.toMatchObject({ code: '40001' })
    expect(always.log.filter((sql) => sql === 'BEGIN')).toHaveLength(3)

    const unique = connector((sql) => {
      if (sql.startsWith('INSERT')) throw sqlError({ code: '23505' })
      return { rows: [], rowCount: 0 }
    })
    const other = new CockroachDatabase(unique.connector, fastRetry)
    const error = await other.transaction((tx) => tx.query('INSERT INTO t VALUES (?)', [1])).catch((reason: unknown) => reason)
    expect(other.isUniqueViolation(error)).toBe(true)
    expect(other.isRetryable(error)).toBe(false)
    expect(unique.log.filter((sql) => sql === 'BEGIN')).toHaveLength(1)
  })

  it('maps health states', async () => {
    const state = async (script: () => { rows: unknown[]; rowCount: number }): Promise<string> => (await new CockroachDatabase(connector(script).connector, fastRetry).health()).state
    expect(await state(() => ({ rows: [], rowCount: 1 }))).toBe('connected')
    expect(
      await state(() => {
        throw sqlError({ code: '28P01' })
      })
    ).toBe('misconfigured')
    expect(
      await state(() => {
        throw sqlError({ errno: 'ECONNREFUSED' })
      })
    ).toBe('unavailable')
  })
})

describe('tidb adapter', () => {
  function pool(script: (sql: string) => unknown): { pool: MysqlPoolLike; log: string[]; released: number } {
    const state = { log: [] as string[], released: 0 }
    return {
      get log() {
        return state.log
      },
      get released() {
        return state.released
      },
      pool: {
        async getConnection() {
          return {
            async query(sql: string) {
              state.log.push(sql)
              return [script(sql), undefined] as [unknown, unknown]
            },
            release() {
              state.released += 1
            }
          }
        },
        async end() {
          state.log.push('pool closed')
        }
      }
    }
  }

  it('uses START TRANSACTION and normalises driver results', async () => {
    const fake = pool((sql) => (sql.startsWith('SELECT') ? [{ id: 1 }] : { affectedRows: 3 }))
    const database = new TidbDatabase(fake.pool, fastRetry)
    const result = await database.transaction(async (tx) => {
      const updated = await tx.query('UPDATE t SET a = ?', [1])
      const rows = await tx.query('SELECT id FROM t')
      return { updated: updated.rowCount, rows: rows.rows }
    })
    expect(result).toEqual({ updated: 3, rows: [{ id: 1 }] })
    expect(fake.log).toEqual(['START TRANSACTION', 'UPDATE t SET a = ?', 'SELECT id FROM t', 'COMMIT'])
    expect(fake.released).toBe(1)
    await database.close()
    await database.close()
    expect(fake.log.filter((entry) => entry === 'pool closed')).toHaveLength(1)
  })

  it('retries write conflicts and deadlocks, and classifies errors', async () => {
    let conflicts = 1
    const fake = pool((sql) => {
      if (sql === 'COMMIT' && conflicts > 0) {
        conflicts -= 1
        throw sqlError({ errno: 9007 })
      }
      return { affectedRows: 0 }
    })
    const database = new TidbDatabase(fake.pool, fastRetry)
    await database.transaction(async () => undefined)
    expect(fake.log).toEqual(['START TRANSACTION', 'COMMIT', 'ROLLBACK', 'START TRANSACTION', 'COMMIT'])
    expect(database.isRetryable(sqlError({ errno: 1213 }))).toBe(true)
    expect(database.isRetryable(sqlError({ errno: 1064 }))).toBe(false)
    expect(database.isUniqueViolation(sqlError({ errno: 1062 }))).toBe(true)
    const down = new TidbDatabase(
      pool(() => {
        throw sqlError({ errno: 1045 })
      }).pool,
      fastRetry
    )
    expect((await down.health()).state).toBe('misconfigured')
  })
})

describe('tidb serverless adapter', () => {
  it('runs transactions through the HTTP driver handle', async () => {
    const log: string[] = []
    const connection: ServerlessConnection = {
      async execute(sql) {
        log.push(sql)
        return { rows: [{ ok: 1 }], rowsAffected: null }
      },
      async begin() {
        log.push('begin')
        return {
          async execute(sql) {
            log.push(`tx:${sql}`)
            return { rows: null, rowsAffected: 2 }
          },
          async commit() {
            log.push('commit')
          },
          async rollback() {
            log.push('rollback')
          }
        }
      }
    }
    const database = new TidbServerlessDatabase(connection, fastRetry)
    expect((await database.query('SELECT 1')).rows).toEqual([{ ok: 1 }])
    const count = await database.transaction(async (tx) => (await tx.query('UPDATE t SET a = 1')).rowCount)
    expect(count).toBe(2)
    await expect(
      database.transaction(async () => {
        throw new Error('stop')
      })
    ).rejects.toThrowError('stop')
    expect(log).toEqual(['SELECT 1', 'begin', 'tx:UPDATE t SET a = 1', 'commit', 'begin', 'rollback'])
    expect(database.authDatabase()).toMatchObject({ type: 'mysql', transaction: true, dialect: expect.any(TidbServerlessDialect) })
  })
})

describe('cockroachdb on Cloudflare Workers', () => {
  function fakeDriver(): { driver: PgDriver; log: string[] } {
    const log: string[] = []
    let pools = 0
    let clients = 0
    const client = (label: string): PgPooledClient => ({
      async query(text) {
        log.push(`${label}: ${text}`)
        return { rows: [{ ok: 1 }], rowCount: 1, command: 'SELECT' }
      },
      release(destroy) {
        log.push(`${label}: released${destroy === true ? ' and destroyed' : ''}`)
      }
    })
    const driver: PgDriver = {
      pool(max) {
        pools += 1
        const id = pools
        log.push(`pool ${id}: opened with at most ${max} connections`)
        return {
          connect: async () => client(`pool ${id}`),
          async end() {
            log.push(`pool ${id}: ended`)
          }
        }
      },
      async client() {
        clients += 1
        return client(`single client ${clients}`)
      }
    }
    return { driver, log }
  }

  function worker(): WorkerContext & { settle(): Promise<void> } {
    const tasks: Promise<unknown>[] = []
    return {
      waitUntil(task) {
        tasks.push(task.catch(() => undefined))
      },
      async settle() {
        for (let index = 0; index < tasks.length; index += 1) await tasks[index]
      }
    }
  }

  it('gives each request its own pool, shared by queries, transactions and Better Auth, and ends it afterwards', async () => {
    const fake = fakeDriver()
    const runtime = workerRuntime({})
    const connector = requestScopedConnector(fake.driver, 3, runtime)
    const database = new CockroachDatabase(connector, fastRetry)
    const auth = connector.authHandle() as { connect(): Promise<PgPooledClient>; end(): Promise<void>; options: object }

    const first = worker()
    await runtime.handle(first, async () => {
      await database.query('SELECT 1')
      await database.transaction(async (tx) => {
        await tx.query('UPDATE t SET a = ? WHERE id = ?', [1, 'x'])
      })
      const client = await auth.connect()
      await client.query('select session')
      client.release()
    })
    await first.settle()
    expect(fake.log).toEqual([
      'pool 1: opened with at most 3 connections',
      'pool 1: SELECT 1',
      'pool 1: released',
      'pool 1: BEGIN',
      'pool 1: UPDATE t SET a = $1 WHERE id = $2',
      'pool 1: COMMIT',
      'pool 1: released',
      'pool 1: select session',
      'pool 1: released',
      'pool 1: ended'
    ])

    const second = worker()
    await runtime.handle(second, () => database.query('SELECT 2'))
    await second.settle()
    expect(fake.log.slice(10)).toEqual(['pool 2: opened with at most 3 connections', 'pool 2: SELECT 2', 'pool 2: released', 'pool 2: ended'])
    await auth.end()
    await database.close()
    expect(fake.log).toHaveLength(14)
  })

  it('keeps the pool open for background work that outlives the response', async () => {
    const fake = fakeDriver()
    const runtime = workerRuntime({})
    const database = new CockroachDatabase(requestScopedConnector(fake.driver, 2, runtime), fastRetry)
    const context = worker()
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    await runtime.handle(context, async () => {
      await database.query('SELECT 1')
      runtime.waitUntil(gate.then(() => database.query('SELECT background')))
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(fake.log).not.toContain('pool 1: ended')
    release()
    await context.settle()
    expect(fake.log.slice(-3)).toEqual(['pool 1: SELECT background', 'pool 1: released', 'pool 1: ended'])
  })

  it('falls back to one short-lived client per operation outside a request', async () => {
    const fake = fakeDriver()
    const connector = requestScopedConnector(fake.driver, 3, workerRuntime({}))
    const database = new CockroachDatabase(connector, fastRetry)
    await database.query('SELECT 1')
    await database.query('SELECT 2')
    const client = await (connector.authHandle() as { connect(): Promise<PgPooledClient> }).connect()
    client.release()
    expect(fake.log).toEqual(['single client 1: SELECT 1', 'single client 1: released', 'single client 2: SELECT 2', 'single client 2: released', 'single client 3: released'])
  })

  it('caps the pool at five connections and reads the Hyperdrive connection string when a request opens its pool', async () => {
    const remote = { STORAGE_PROVIDER: 'b2', STORAGE_BUCKET: 'unused', STORAGE_ENDPOINT: 'https://s3.example.test', STORAGE_ACCESS_KEY_ID: 'unused', STORAGE_SECRET_ACCESS_KEY: 'unused', DATABASE_PROVIDER: 'cockroachdb' }
    const opened: string[] = []
    const fake = fakeDriver()
    const recording = (connectionString: () => string): PgDriver => ({
      pool(max) {
        opened.push(`${connectionString()} with at most ${max}`)
        return fake.driver.pool(max)
      },
      client: () => fake.driver.client()
    })
    let reads = 0
    const binding = {
      get connectionString(): string {
        reads += 1
        return `postgresql://hyperdrive.test/read-${reads}`
      }
    }
    const runtime = workerRuntime({ HYPERDRIVE: binding })
    const env = loadEnv({ ...baseEnv, ...remote, DATABASE_URL: 'postgresql://direct.test/app', DATABASE_POOL_MAX: '10' }, runtime)
    const database = new CockroachDatabase(workerCockroachConnector(env, runtime, recording), fastRetry)
    expect([reads, opened]).toEqual([1, []])
    for (let request = 0; request < 2; request += 1) {
      const context = worker()
      await runtime.handle(context, async () => {
        await database.query('SELECT 1')
        await database.query('SELECT 2')
      })
      await context.settle()
    }
    expect(opened).toEqual(['postgresql://hyperdrive.test/read-2 with at most 5', 'postgresql://hyperdrive.test/read-3 with at most 5'])

    const direct = workerRuntime({})
    const small = loadEnv({ ...baseEnv, ...remote, DATABASE_URL: 'postgresql://direct.test/app', DATABASE_POOL_MAX: '2' }, direct)
    const context = worker()
    await direct.handle(context, () => new CockroachDatabase(workerCockroachConnector(small, direct, recording), fastRetry).query('SELECT 3'))
    await context.settle()
    expect(opened[2]).toBe('postgresql://direct.test/app with at most 2')
    expect(() => workerCockroachConnector({ ...small, DATABASE_URL: undefined }, direct, recording)).toThrowError(/HYPERDRIVE binding or DATABASE_URL/)
  })

  it('hands Better Auth a handle that Kysely drives as a PostgreSQL pool', async () => {
    const fake = fakeDriver()
    const runtime = workerRuntime({})
    const handle = requestScopedConnector(fake.driver, 3, runtime).authHandle() as ConstructorParameters<typeof PostgresDialect>[0]['pool'] & object
    expect('connect' in handle && !('getConnection' in handle) && !('createDriver' in handle) && !('dialect' in handle)).toBe(true)
    const db = new Kysely<unknown>({ dialect: new PostgresDialect({ pool: handle }) })
    const context = worker()
    await runtime.handle(context, async () => {
      await sql`select 1`.execute(db)
      await db.transaction().execute(async (trx) => {
        await sql`select 2`.execute(trx)
      })
    })
    await context.settle()
    expect(fake.log).toEqual(['pool 1: opened with at most 3 connections', 'pool 1: select 1', 'pool 1: released', 'pool 1: begin', 'pool 1: select 2', 'pool 1: commit', 'pool 1: released', 'pool 1: ended'])
  })
})

describe('database providers on Cloudflare Workers', () => {
  const remote = { STORAGE_PROVIDER: 'b2', STORAGE_BUCKET: 'unused', STORAGE_ENDPOINT: 'https://s3.example.test', STORAGE_ACCESS_KEY_ID: 'unused', STORAGE_SECRET_ACCESS_KEY: 'unused' }

  it('selects an adapter for d1, cockroachdb and tidb-serverless', () => {
    const runtime = workerRuntime({ DB: createFakeD1().binding, HYPERDRIVE: { connectionString: 'postgresql://hyperdrive.test/app' } })
    const select = (settings: Record<string, string>): DatabaseProvider => workerPlatform.database(loadEnv({ ...baseEnv, ...remote, ...settings }, runtime), runtime)
    expect(select({ DATABASE_PROVIDER: 'd1' })).toBeInstanceOf(D1Database)
    expect(select({ DATABASE_PROVIDER: 'cockroachdb' })).toBeInstanceOf(CockroachDatabase)
    expect(select({ DATABASE_PROVIDER: 'tidb-serverless', DATABASE_URL: 'mysql://gateway.tidb.test/app' })).toBeInstanceOf(TidbServerlessDatabase)
  })

  it('refuses the providers that need Node.js', () => {
    const runtime = workerRuntime({})
    const env = loadEnv({ ...baseEnv, ...remote, DATABASE_PROVIDER: 'cockroachdb', DATABASE_URL: 'postgresql://direct.test/app' }, runtime)
    for (const provider of ['sqlite', 'tidb'] as const) {
      expect(() => workerPlatform.database({ ...env, DATABASE_PROVIDER: provider }, runtime)).toThrowError(`${provider} is not available on Cloudflare Workers`)
    }
  })
})

describe('tidb serverless dialect for Better Auth', () => {
  interface Call {
    via: 'connection' | 'transaction'
    sql: string
    params: unknown[]
    decoders: ServerlessDecoders | undefined
  }

  function fakeConnection(result: (sqlText: string) => { rows: unknown[] | null; rowsAffected: number | null; lastInsertId: string | null }): { connection: ServerlessConnection; calls: Call[]; events: string[] } {
    const calls: Call[] = []
    const events: string[] = []
    const run = (via: Call['via']) => async (text: string, params: unknown[], options: { fullResult: true; decoders?: ServerlessDecoders }) => {
      calls.push({ via, sql: text, params, decoders: options.decoders })
      return result(text)
    }
    const connection: ServerlessConnection = {
      execute: run('connection'),
      async begin() {
        events.push('begin')
        return {
          execute: run('transaction'),
          async commit() {
            events.push('commit')
          },
          async rollback() {
            events.push('rollback')
          }
        }
      }
    }
    return { connection, calls, events }
  }

  const empty = { rows: [], rowsAffected: 0, lastInsertId: null }
  const hostZone = process.env['TZ']

  beforeAll(() => {
    process.env['TZ'] = 'Asia/Dhaka'
  })

  afterAll(() => {
    if (hostZone === undefined) delete process.env['TZ']
    else process.env['TZ'] = hostZone
  })

  it('runs these checks in a zone that is not UTC', () => {
    expect(new Date('2026-11-13T08:34:01.940').toISOString()).toBe('2026-11-13T02:34:01.940Z')
  })

  it('compiles MySQL statements and maps the driver result', async () => {
    const fake = fakeConnection((text) => (text.startsWith('select') ? { rows: [{ id: 'u1', email: 'ada@example.test' }], rowsAffected: 0, lastInsertId: null } : { rows: null, rowsAffected: 1, lastInsertId: '0' }))
    const db = new Kysely<any>({ dialect: new TidbServerlessDialect(fake.connection) })
    const rows = await db.selectFrom('user').selectAll().where('email', '=', 'ada@example.test').limit(1).execute()
    expect(rows).toEqual([{ id: 'u1', email: 'ada@example.test' }])
    const createdAt = new Date('2026-11-13T08:34:01.940Z')
    const inserted = await db.insertInto('user').values({ id: 'u2', emailVerified: 0, createdAt }).executeTakeFirst()
    expect([inserted.insertId, inserted.numInsertedOrUpdatedRows]).toEqual([undefined, 1n])
    const updated = await db.updateTable('user').set({ name: 'Ada' }).where('id', '=', 'u2').executeTakeFirst()
    expect(updated.numUpdatedRows).toBe(1n)
    expect(fake.calls.map((call) => [call.via, call.sql, call.params])).toEqual([
      ['connection', 'select * from `user` where `email` = ? limit ?', ['ada@example.test', 1]],
      ['connection', 'insert into `user` (`id`, `emailVerified`, `createdAt`) values (?, ?, ?)', ['u2', 0, createdAt]],
      ['connection', 'update `user` set `name` = ? where `id` = ?', ['Ada', 'u2']]
    ])
    expect(fake.calls.every((call) => call.decoders === serverlessAuthDecoders)).toBe(true)
    await db.destroy()
  })

  it('reports an auto-increment id when the server assigns one', async () => {
    const fake = fakeConnection(() => ({ rows: null, rowsAffected: 1, lastInsertId: '42' }))
    const db = new Kysely<any>({ dialect: new TidbServerlessDialect(fake.connection) })
    expect((await db.insertInto('counter').values({ label: 'x' }).executeTakeFirst()).insertId).toBe(42n)
  })

  it('runs a transaction on one driver session and returns to plain statements afterwards', async () => {
    const fake = fakeConnection(() => empty)
    const db = new Kysely<any>({ dialect: new TidbServerlessDialect(fake.connection) })
    await db.transaction().execute(async (trx) => {
      await trx.insertInto('user').values({ id: 'u1' }).execute()
      await trx.insertInto('account').values({ id: 'a1', userId: 'u1' }).execute()
    })
    await db.selectFrom('user').selectAll().execute()
    expect(fake.events).toEqual(['begin', 'commit'])
    expect(fake.calls.map((call) => call.via)).toEqual(['transaction', 'transaction', 'connection'])

    await expect(
      db.transaction().execute(async (trx) => {
        await trx.insertInto('user').values({ id: 'u2' }).execute()
        throw new Error('account could not be created')
      })
    ).rejects.toThrowError('account could not be created')
    expect(fake.events).toEqual(['begin', 'commit', 'begin', 'rollback'])
    expect(fake.calls.at(-1)?.via).toBe('transaction')
  })

  it('returns a driver connection to plain statements once its transaction has ended', async () => {
    const fake = fakeConnection(() => empty)
    const driver = new TidbServerlessDialect(fake.connection).createDriver()
    const connection = await driver.acquireConnection()
    await driver.beginTransaction(connection, {})
    await expect(driver.beginTransaction(connection, {})).rejects.toThrowError(/already open/)
    await connection.executeQuery(CompiledQuery.raw('select 1'))
    await driver.commitTransaction(connection)
    await connection.executeQuery(CompiledQuery.raw('select 2'))
    expect(fake.calls.map((call) => [call.via, call.sql])).toEqual([
      ['transaction', 'select 1'],
      ['connection', 'select 2']
    ])
    await expect(driver.commitTransaction(connection)).rejects.toThrowError(/no transaction to commit/)
    await expect(driver.rollbackTransaction(connection)).rejects.toThrowError(/no transaction to rollback/)
    expect(() => connection.streamQuery(CompiledQuery.raw('select 3'), 10)).toThrowError(/does not stream/)
    await driver.releaseConnection(connection)
    await driver.destroy()
  })

  it('decodes timestamps as UTC and keeps integers precise', () => {
    const decode = (type: string, raw: string): unknown => serverlessAuthDecoders[type]?.(raw)
    expect((decode('TIMESTAMP', '2026-11-13 08:34:01.940') as Date).toISOString()).toBe('2026-11-13T08:34:01.940Z')
    expect((decode('DATETIME', '2026-11-13 08:34:01') as Date).toISOString()).toBe('2026-11-13T08:34:01.000Z')
    expect(decode('BIGINT', '42')).toBe(42)
    expect(decode('UNSIGNED BIGINT', '9007199254740993')).toBe('9007199254740993')
    expect(serverlessAuthDecoders['VARCHAR']).toBeUndefined()
  })

  it('round-trips dates and booleans through the real driver in UTC', async () => {
    const statements: string[] = []
    const gateway = async (_url: string, init?: { headers: Record<string, string>; body: string }): Promise<Response> => {
      const statement = (JSON.parse(init?.body ?? '{}') as { query: string }).query
      statements.push(statement)
      const payload = statement.startsWith('select')
        ? {
            types: [
              { name: 'id', type: 'VARCHAR', nullable: false },
              { name: 'emailVerified', type: 'TINYINT', nullable: false },
              { name: 'createdAt', type: 'TIMESTAMP', nullable: false },
              { name: 'visits', type: 'BIGINT', nullable: true }
            ],
            rows: [['u1', '1', '2026-11-13 08:34:01.940', '7']],
            rowsAffected: 0,
            sLastInsertID: '0'
          }
        : { types: [], rows: [], rowsAffected: 1, sLastInsertID: '0' }
      return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json', 'TiDB-Session': 'session-1' } })
    }
    const database = new TidbServerlessDatabase(createServerlessConnection('mysql://user:secret@gateway.example.test/app', gateway), fastRetry)
    const handle = database.authDatabase() as { dialect: Dialect; type: string; transaction: boolean }
    expect([handle.type, handle.transaction]).toEqual(['mysql', true])
    const db = new Kysely<any>({ dialect: handle.dialect })
    const createdAt = new Date('2026-11-13T08:34:01.940Z')
    await db.insertInto('user').values({ id: 'u1', name: "O'Brien", emailVerified: 1, createdAt }).execute()
    const row = await db.selectFrom('user').selectAll().where('id', '=', 'u1').executeTakeFirstOrThrow()
    expect(statements).toEqual(["insert into `user` (`id`, `name`, `emailVerified`, `createdAt`) values ('u1', 'O\\'Brien', 1, '2026-11-13T08:34:01.940')", "select * from `user` where `id` = 'u1'"])
    expect(row).toEqual({ id: 'u1', emailVerified: 1, createdAt, visits: 7 })
    expect(row.createdAt).toBeInstanceOf(Date)
  })
})

