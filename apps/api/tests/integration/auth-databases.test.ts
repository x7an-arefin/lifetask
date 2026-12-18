import mysql from 'mysql2/promise'
import pg from 'pg'
import { getMigrations } from 'better-auth/db/migration'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { DatabaseProvider } from '../../src/core/ports/database.js'
import { BetterAuthProvider } from '../../src/infrastructure/auth/better-auth.js'
import { createServerlessConnection, TidbServerlessDatabase } from '../../src/infrastructure/database/tidb-serverless.js'
import { nodePlatform } from '../../src/infrastructure/node-platform.js'
import type { PlatformFactory } from '../../src/infrastructure/providers.js'
import { workerPlatform } from '../../src/infrastructure/worker-platform.js'
import { workerRuntime, type WorkerRuntime } from '../../src/infrastructure/worker-runtime.js'
import { applyMigrations, createTestApp, type TestApp } from '../support/harness.js'
import { createTidbGateway, type TidbGateway } from '../support/tidb-gateway.js'

const origin = 'http://localhost:3000'
const password = 'correct-horse-battery-staple'
const week = 7 * 24 * 60 * 60 * 1000
const probe = '/files/00000000-0000-4000-8000-000000000000'
const authEnv = { AUTH_PROVIDER: 'better-auth', AUTH_ALLOW_MOCK: 'false', BETTER_AUTH_SECRET: 'integration-secret-integration-secret-01' }
const remoteStorage = { STORAGE_PROVIDER: 'b2', STORAGE_BUCKET: 'unused', STORAGE_ENDPOINT: 'https://s3.example.test', STORAGE_ACCESS_KEY_ID: 'unused', STORAGE_SECRET_ACCESS_KEY: 'unused' }

interface Scratch {
  url: string
  admin(sql: string): Promise<Record<string, unknown>[]>
  drop(): Promise<void>
}

interface Running {
  app: TestApp
  runtime: WorkerRuntime | null
  gateway: TidbGateway | null
  dialect: 'postgres' | 'mysql'
}

interface Target {
  name: string
  base: string | undefined
  create(base: string): Promise<Scratch>
  open(url: string): Promise<Running>
}

const databaseName = (): string => `bf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

function withDatabase(base: string, name: string): string {
  const url = new URL(base)
  url.pathname = `/${name}`
  return url.href
}

async function createCockroachDatabase(base: string): Promise<Scratch> {
  const name = databaseName()
  const run = async (connectionString: string, sql: string): Promise<Record<string, unknown>[]> => {
    const connection = new pg.Client({ connectionString })
    await connection.connect()
    try {
      return (await connection.query(sql)).rows as Record<string, unknown>[]
    } finally {
      await connection.end()
    }
  }
  await run(base, `CREATE DATABASE ${name}`)
  const url = withDatabase(base, name)
  return {
    url,
    admin: (sql) => run(url, sql),
    async drop() {
      await run(base, `DROP DATABASE IF EXISTS ${name} CASCADE`)
    }
  }
}

async function createTidbDatabase(base: string): Promise<Scratch> {
  const name = databaseName()
  const run = async (uri: string, sql: string): Promise<Record<string, unknown>[]> => {
    const connection = await mysql.createConnection({ uri })
    try {
      const [rows] = await connection.query(sql)
      return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []
    } finally {
      await connection.end()
    }
  }
  await run(base, `CREATE DATABASE ${name}`)
  const url = withDatabase(base, name)
  return {
    url,
    admin: (sql) => run(url, sql),
    async drop() {
      await run(base, `DROP DATABASE IF EXISTS ${name}`)
    }
  }
}

const workersDatabase: PlatformFactory = { database: (env, runtime) => workerPlatform.database(env, runtime), storage: (env, runtime, s3) => workerPlatform.storage(env, runtime, s3) }

const targets: Target[] = [
  {
    name: 'cockroachdb through a process-wide pool (Node.js)',
    base: process.env.TEST_COCKROACHDB_URL,
    create: createCockroachDatabase,
    async open(url) {
      const app = await createTestApp({ env: { ...authEnv, DATABASE_PROVIDER: 'cockroachdb', DATABASE_URL: url }, dispatchOutbox: false, platform: nodePlatform })
      await applyMigrations(app.infrastructure.database, 'cockroachdb')
      return { app, runtime: null, gateway: null, dialect: 'postgres' }
    }
  },
  {
    name: 'cockroachdb through request-scoped pools (Cloudflare Workers)',
    base: process.env.TEST_COCKROACHDB_URL,
    create: createCockroachDatabase,
    async open(url) {
      const runtime = workerRuntime({})
      const app = await createTestApp({ env: { ...authEnv, ...remoteStorage, DATABASE_PROVIDER: 'cockroachdb', DATABASE_URL: url }, dispatchOutbox: false, platform: workersDatabase, runtime })
      await applyMigrations(app.infrastructure.database, 'cockroachdb')
      return { app, runtime, gateway: null, dialect: 'postgres' }
    }
  },
  {
    name: 'cockroachdb through a Hyperdrive binding (Cloudflare Workers)',
    base: process.env.TEST_COCKROACHDB_URL,
    create: createCockroachDatabase,
    async open(url) {
      const runtime = workerRuntime({ HYPERDRIVE: { connectionString: url } })
      const app = await createTestApp({ env: { ...authEnv, ...remoteStorage, DATABASE_PROVIDER: 'cockroachdb' }, dispatchOutbox: false, platform: workersDatabase, runtime })
      await applyMigrations(app.infrastructure.database, 'cockroachdb')
      return { app, runtime, gateway: null, dialect: 'postgres' }
    }
  },
  {
    name: 'tidb through a process-wide pool (Node.js)',
    base: process.env.TEST_TIDB_URL,
    create: createTidbDatabase,
    async open(url) {
      const app = await createTestApp({ env: { ...authEnv, DATABASE_PROVIDER: 'tidb', DATABASE_URL: url }, dispatchOutbox: false, platform: nodePlatform })
      await applyMigrations(app.infrastructure.database, 'tidb')
      return { app, runtime: null, gateway: null, dialect: 'mysql' }
    }
  },
  {
    name: 'tidb through the serverless HTTP driver (Cloudflare Workers)',
    base: process.env.TEST_TIDB_URL,
    create: createTidbDatabase,
    async open(url) {
      const gateway = createTidbGateway(url)
      const throughGateway = new URL(url)
      throughGateway.hostname = 'gateway.tidb.test'
      throughGateway.port = ''
      const database: DatabaseProvider = new TidbServerlessDatabase(createServerlessConnection(throughGateway.href, gateway.fetch))
      const runtime = workerRuntime({})
      const app = await createTestApp({ env: { ...authEnv, ...remoteStorage, DATABASE_PROVIDER: 'tidb-serverless', DATABASE_URL: url }, dispatchOutbox: false, platform: workersDatabase, runtime, overrides: { database } })
      await applyMigrations(app.infrastructure.database, 'tidb')
      return { app, runtime, gateway, dialect: 'mysql' }
    }
  }
]

const configuredTargets = targets.filter((target) => target.base)
if (!configuredTargets.length) it.skip('requires TEST_COCKROACHDB_URL or TEST_TIDB_URL', () => {})

describe.each(configuredTargets)('better auth on $name', (target) => {
  let scratch: Scratch
  let running: Running
  let cookie = ''
  let clients = 0
  let migrated = 0
  const email = 'ada@example.test'

  async function request(path: string, init: RequestInit = {}): Promise<Response> {
    clients += 1
    const headers = { ...(init.headers as Record<string, string> | undefined), 'x-forwarded-for': `10.${targets.indexOf(target)}.${Math.floor(clients / 250)}.${clients % 250}` }
    const send = (): Promise<Response> => Promise.resolve(running.app.instance.hono.request(path, { ...init, headers }))
    if (running.runtime === null) return send()
    const background: Promise<unknown>[] = []
    const response = await running.runtime.handle({ waitUntil: (task) => void background.push(task.catch(() => undefined)) }, send)
    for (let index = 0; index < background.length; index += 1) await background[index]
    return response
  }

  const post = (path: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> =>
    request(path, { method: 'POST', headers: { 'content-type': 'application/json', origin, ...headers }, body: JSON.stringify(body) })

  const cookieOf = (response: Response): string =>
    response.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; ')

  beforeAll(async () => {
    scratch = await target.create(target.base as string)
    running = await target.open(scratch.url)
    migrated = running.gateway?.statements.length ?? 0
  })

  afterAll(async () => {
    await running?.app.close()
    await running?.gateway?.close()
    await scratch?.drop()
  })

  it('finds the schema Better Auth expects', async () => {
    const provider = running.app.infrastructure.auth as BetterAuthProvider
    const plan = await getMigrations(provider.instance.options)
    expect([plan.toBeCreated, plan.toBeAdded]).toEqual([[], []])
  })

  it('signs up and stores timestamps without a time zone shift', async () => {
    const before = Date.now()
    const response = await post('/api/auth/sign-up/email', { name: 'Ada', email, password })
    const text = await response.text()
    expect([response.status, text.slice(0, 200)]).toEqual([200, expect.stringContaining(email)])
    cookie = cookieOf(response)
    const session = await request('/api/auth/get-session', { headers: { cookie } })
    const body = (await session.json()) as { user: { email: string; emailVerified: boolean; createdAt: string; role: string; banned: boolean | null }; session: { expiresAt: string; createdAt: string } }
    expect(body.user).toMatchObject({ email, emailVerified: false, role: 'user' })
    expect(body.user.banned === false || body.user.banned === null).toBe(true)
    const created = Date.parse(body.user.createdAt)
    const expires = Date.parse(body.session.expiresAt)
    expect(created).toBeGreaterThanOrEqual(before - 1000)
    expect(created).toBeLessThanOrEqual(Date.now() + 1000)
    expect(Math.abs(expires - created - week)).toBeLessThan(60_000)
  })

  it('refuses a second account for the same address and a wrong password', async () => {
    expect((await post('/api/auth/sign-up/email', { name: 'Imposter', email, password })).status).toBe(422)
    expect((await post('/api/auth/sign-in/email', { email, password: 'not-the-right-password' })).status).toBe(401)
    const users = await scratch.admin(running.dialect === 'postgres' ? 'SELECT count(*) AS n FROM "user"' : 'SELECT count(*) AS n FROM `user`')
    expect(Number(users[0]?.['n'])).toBe(1)
  })

  it('signs in and passes the session check of a protected route', async () => {
    const response = await post('/api/auth/sign-in/email', { email, password })
    expect(response.status).toBe(200)
    expect((await request(probe)).status).toBe(401)
    expect((await request(probe, { headers: { cookie: cookieOf(response) } })).status).toBe(404)
  })

  it('serves concurrent requests', async () => {
    const responses = await Promise.all(Array.from({ length: 8 }, () => request('/api/auth/get-session', { headers: { cookie } })))
    const bodies = (await Promise.all(responses.map((response) => response.json()))) as Array<{ user?: { email?: string } } | null>
    expect(bodies.map((body) => body?.user?.email)).toEqual(Array.from({ length: 8 }, () => email))
  })

  it('refuses a banned user and forgets a session after sign-out', async () => {
    const signOut = await post('/api/auth/sign-out', {}, { cookie })
    expect(signOut.status).toBe(200)
    expect(await (await request('/api/auth/get-session', { headers: { cookie } })).json()).toBeNull()
    const again = cookieOf(await post('/api/auth/sign-in/email', { email, password }))
    expect((await request(probe, { headers: { cookie: again } })).status).toBe(404)
    await scratch.admin(running.dialect === 'postgres' ? 'UPDATE "user" SET "banned" = true' : 'UPDATE `user` SET `banned` = 1')
    expect((await request(probe, { headers: { cookie: again } })).status).toBe(401)
  })

  it.skipIf(target.name.includes('Node.js') || target.name.includes('HTTP'))('leaves no connection open after the requests', async () => {
    const sessions = await scratch.admin("SELECT count(*) AS n FROM [SHOW SESSIONS] WHERE application_name NOT LIKE '$ %'")
    expect(Number(sessions[0]?.['n'])).toBe(1)
  })

  it.skipIf(!target.name.includes('HTTP'))('ran sign-up inside one transaction on a driver session', () => {
    const statements = (running.gateway?.statements ?? []).slice(migrated)
    const begin = statements.indexOf('BEGIN')
    const commit = statements.indexOf('COMMIT')
    const between = statements.slice(begin + 1, commit)
    expect(begin).toBeGreaterThanOrEqual(0)
    expect(commit).toBeGreaterThan(begin)
    expect(between.some((statement) => statement.startsWith('insert into `user`'))).toBe(true)
    expect(between.some((statement) => statement.startsWith('insert into `account`'))).toBe(true)
  })
})
