import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp, type AppInstance } from '../../src/app.js'
import { loadEnv, type Env } from '../../src/core/config/env.js'
import { AppLogger } from '../../src/core/logging/logger.js'
import type { DatabaseProvider } from '../../src/core/ports/database.js'
import type { AppRuntime } from '../../src/core/runtime/bindings.js'
import { SqliteDatabase } from '../../src/infrastructure/database/sqlite.js'
import { nodePlatform } from '../../src/infrastructure/node-platform.js'
import { createInfrastructure, type Infrastructure, type InfrastructureOverrides, type PlatformFactory } from '../../src/infrastructure/providers.js'
import { FixedClock } from '../../src/shared/time.js'

export const baseEnv: Record<string, string> = {
  NODE_ENV: 'test',
  APP_NAME: 'backend-under-test',
  APP_URL: 'http://localhost:3000',
  LOG_LEVEL: 'error',
  DATABASE_PROVIDER: 'sqlite',
  SQLITE_PATH: ':memory:',
  AUTH_PROVIDER: 'mock',
  AUTH_ALLOW_MOCK: 'true',
  EMAIL_PROVIDER: 'console',
  STORAGE_PROVIDER: 'local',
  STORAGE_SIGNING_SECRET: 'test-signing-secret-with-enough-length',
  PLUNK_WEBHOOK_SECRET: 'test-webhook-secret-with-enough-length',
  MONITORING_PROVIDER: 'none',
  OUTBOX_POLL_INTERVAL_MS: '0',
  RATE_LIMIT_MAX: '100000'
}

export interface TestResponse {
  status: number
  headers: Headers
  body: any
  raw: Response
}

export interface TestApp {
  instance: AppInstance
  infrastructure: Infrastructure
  env: Env
  clock: FixedClock
  background: Promise<unknown>[]
  send(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<TestResponse>
  sendBytes(method: string, path: string, bytes: Uint8Array, headers: Record<string, string>): Promise<TestResponse>
  settle(): Promise<void>
  close(): Promise<void>
}

export interface TestAppOptions {
  env?: Record<string, string>
  overrides?: InfrastructureOverrides
  dispatchOutbox?: boolean
  migrate?: boolean
  runtime?: AppRuntime
  platform?: PlatformFactory
}

export async function applyMigrations(database: DatabaseProvider, dialect: 'cockroachdb' | 'tidb'): Promise<string[]> {
  const directory = join(import.meta.dirname, '..', '..', 'migrations', dialect)
  const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort()
  for (const file of files) {
    const statements = (await readFile(join(directory, file), 'utf8'))
      .split(/;\s*(?:\r?\n|$)/)
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0)
    await database.transaction(async (tx) => {
      for (const statement of statements) await tx.query(statement)
    })
  }
  return files
}

export async function applySqliteMigrations(database: SqliteDatabase): Promise<string[]> {
  const directory = join(import.meta.dirname, '..', '..', 'migrations', 'sqlite')
  const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort()
  for (const file of files) await database.exec(await readFile(join(directory, file), 'utf8'))
  return files
}

export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const storageDir = await mkdtemp(join(tmpdir(), 'backend-storage-'))
  const background: Promise<unknown>[] = []
  const dispatch = options.dispatchOutbox ?? true
  const runtime: AppRuntime = options.runtime ?? {
    name: 'node',
    bindings: {},
    waitUntil(task) {
      background.push(task.catch(() => undefined))
    },
    requestResource() {
      return null
    }
  }
  const env = loadEnv({ ...baseEnv, STORAGE_LOCAL_DIR: storageDir, ...options.env }, runtime)
  const clock = new FixedClock(1_800_000_000_000)
  const infrastructure = createInfrastructure(env, runtime, options.platform ?? nodePlatform, { clock, logger: new AppLogger('error'), ...options.overrides })
  if (!dispatch) infrastructure.outbox.dispatchAfterCommit = () => undefined
  if (options.migrate !== false && infrastructure.database instanceof SqliteDatabase) await applySqliteMigrations(infrastructure.database)
  const instance = await createApp(infrastructure)

  const read = async (response: Response): Promise<TestResponse> => {
    const type = response.headers.get('content-type') ?? ''
    const body = response.status === 204 ? null : type.includes('application/json') ? await response.clone().json() : null
    return { status: response.status, headers: response.headers, body, raw: response }
  }

  return {
    instance,
    infrastructure,
    env,
    clock,
    background,
    async send(method, path, body, headers = {}) {
      const init: RequestInit = { method, headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers } }
      if (body !== undefined) init.body = JSON.stringify(body)
      return read(await instance.hono.request(path, init))
    },
    async sendBytes(method, path, bytes, headers) {
      return read(await instance.hono.request(path, { method, headers, body: bytes }))
    },
    async settle() {
      while (background.length > 0) await background.shift()
    },
    async close() {
      try {
        while (background.length > 0) await background.shift()
        await instance.close()
      } finally {
        await rm(storageDir, { recursive: true, force: true })
      }
    }
  }
}
