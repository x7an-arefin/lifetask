import { describe, expect, it } from 'vitest'
import { ConfigError, loadDatabaseEnv, loadEnv, trustedOrigins } from '../../src/core/config/env.js'
import { nodeRuntime, type AppRuntime } from '../../src/core/runtime/bindings.js'
import { MockAuthProvider } from '../../src/infrastructure/auth/mock.js'
import { baseEnv } from '../support/harness.js'

const node = nodeRuntime()
const workers = (bindings: AppRuntime['bindings'] = {}): AppRuntime => ({ name: 'workers', bindings, waitUntil: () => undefined, requestResource: () => null })

const production: Record<string, string> = {
  NODE_ENV: 'production',
  APP_URL: 'https://api.example.com',
  CORS_ORIGINS: 'https://app.example.com',
  DATABASE_PROVIDER: 'cockroachdb',
  DATABASE_URL: 'postgresql://user:pass@host:26257/db?sslmode=verify-full',
  AUTH_PROVIDER: 'better-auth',
  BETTER_AUTH_SECRET: 'a-production-secret-with-enough-entropy-0123',
  EMAIL_PROVIDER: 'plunk',
  EMAIL_FROM: 'hello@example.com',
  PLUNK_API_KEY: 'sk_live_value',
  PLUNK_WEBHOOK_SECRET: 'webhook-secret-with-enough-length',
  STORAGE_PROVIDER: 'b2',
  STORAGE_BUCKET: 'bucket',
  STORAGE_ENDPOINT: 'https://s3.us-west-004.backblazeb2.com',
  STORAGE_REGION: 'us-west-004',
  STORAGE_ACCESS_KEY_ID: 'id',
  STORAGE_SECRET_ACCESS_KEY: 'key'
}

function issues(source: Record<string, string>, runtime: AppRuntime = node): string[] {
  try {
    loadEnv(source, runtime)
    return []
  } catch (error) {
    if (error instanceof ConfigError) return [...error.issues]
    throw error
  }
}

describe('environment validation', () => {
  it('refuses the placeholder secrets shipped in .env.example', () => {
    expect(issues({ ...production, BETTER_AUTH_SECRET: 'replace-with-at-least-32-random-characters' })).toContain('BETTER_AUTH_SECRET still has the placeholder value from .env.example')
    expect(issues({ ...production, STORAGE_SECRET_ACCESS_KEY: 'Replace-With-your-key' })).toContain('STORAGE_SECRET_ACCESS_KEY still has the placeholder value from .env.example')
    expect(issues(production)).toEqual([])
  })

  it('accepts a complete production configuration', () => {
    const env = loadEnv(production, node)
    expect(env.DATABASE_PROVIDER).toBe('cockroachdb')
    expect(trustedOrigins(env)).toEqual(['https://api.example.com', 'https://app.example.com'])
  })

  it('fails closed in production', () => {
    expect(issues({ ...production, DATABASE_PROVIDER: 'sqlite' }).join()).toMatch(/sqlite is refused in production/)
    expect(issues({ ...production, DATABASE_PROVIDER: 'sqlite', DATABASE_ALLOW_SQLITE_IN_PRODUCTION: 'true' }).join()).toMatch(/in-memory database is refused/)
    expect(issues({ ...production, AUTH_PROVIDER: 'mock', AUTH_ALLOW_MOCK: 'true' }).join()).toMatch(/AUTH_PROVIDER=mock requires/)
    expect(issues({ ...production, EMAIL_PROVIDER: 'console' }).join()).toMatch(/console is refused in production/)
    expect(issues({ ...production, STORAGE_PROVIDER: 'local', STORAGE_SIGNING_SECRET: 'x'.repeat(32) }).join()).toMatch(/local is refused in production/)
    expect(issues({ ...production, APP_URL: 'http://api.example.com' }).join()).toMatch(/https/)
    expect(issues({ ...production, CORS_ORIGINS: '' }).join()).toMatch(/CORS_ORIGINS must list/)
    expect(issues({ ...production, CORS_ORIGINS: '*' }).join()).toMatch(/wildcard/)
    expect(issues({ ...production, BETTER_AUTH_SECRET: 'short' }).join()).toMatch(/BETTER_AUTH_SECRET/)
    expect(issues({ ...production, NODE_ENV: 'staging', EMAIL_PROVIDER: 'console' }).join()).toMatch(/console is refused/)
  })

  it('requires provider credentials without echoing secret values', () => {
    const missing = issues({ ...production, PLUNK_API_KEY: '', DATABASE_URL: '', STORAGE_SECRET_ACCESS_KEY: '' })
    expect(missing.join()).toMatch(/PLUNK_API_KEY is required/)
    expect(missing.join()).toMatch(/DATABASE_URL or a HYPERDRIVE binding/)
    expect(missing.join()).toMatch(/STORAGE_ACCESS_KEY_ID and STORAGE_SECRET_ACCESS_KEY/)
    expect(issues({ ...production, PLUNK_WEBHOOK_SECRET: 'tiny' }).join()).not.toContain('tiny')
    expect(issues({ ...production, MONITORING_PROVIDER: 'newrelic' }).join()).toMatch(/NEW_RELIC_LICENSE_KEY/)
    expect(issues({ ...production, MONITORING_PROVIDER: 'otlp' }).join()).toMatch(/OTLP_ENDPOINT/)
  })

  it('lets the migration script load the database settings of a project whose other settings live elsewhere', () => {
    const workersProject = { NODE_ENV: 'production', DATABASE_PROVIDER: 'cockroachdb', DATABASE_URL: 'postgresql://user:pass@host:26257/db', STORAGE_PROVIDER: 'r2', BETTER_AUTH_SECRET: 'replace-with-at-least-32-random-characters' }
    expect(issues(workersProject).length).toBeGreaterThan(3)
    expect(loadDatabaseEnv(workersProject, node)).toMatchObject({ DATABASE_PROVIDER: 'cockroachdb', DATABASE_URL: 'postgresql://user:pass@host:26257/db', DATABASE_MAX_RETRIES: 3 })
    expect(loadDatabaseEnv({ DATABASE_PROVIDER: 'tidb-serverless', DATABASE_URL: 'mysql://user:pass@host/db' }, node).DATABASE_PROVIDER).toBe('tidb-serverless')
    expect(() => loadDatabaseEnv({ ...workersProject, DATABASE_URL: '' }, node)).toThrowError(/DATABASE_URL or a HYPERDRIVE binding/)
    expect(() => loadDatabaseEnv({ DATABASE_PROVIDER: 'tidb' }, node)).toThrowError(/DATABASE_URL is required for tidb/)
    expect(() => loadDatabaseEnv({ NODE_ENV: 'production', DATABASE_PROVIDER: 'sqlite', SQLITE_PATH: 'data.sqlite' }, node)).toThrowError(/sqlite is refused in production/)
    expect(() => loadDatabaseEnv({ DATABASE_PROVIDER: 'd1' }, node)).toThrowError(/d1 is only available on Cloudflare Workers/)
    expect(() => loadDatabaseEnv({ DATABASE_PROVIDER: 'mongodb' }, node)).toThrowError(ConfigError)
  })

  it('gates mock authentication behind environment and an explicit switch', () => {
    expect(issues({ ...baseEnv, AUTH_ALLOW_MOCK: 'false' }).join()).toMatch(/AUTH_PROVIDER=mock requires/)
    expect(issues({ ...baseEnv, NODE_ENV: 'staging', APP_URL: 'https://x.example', CORS_ORIGINS: 'https://y.example' }).join()).toMatch(/AUTH_PROVIDER=mock requires/)
    expect(issues(baseEnv)).toEqual([])
    expect(() => new MockAuthProvider({ environment: 'production', allowMock: true })).toThrowError(/only available/)
    expect(() => new MockAuthProvider({ environment: 'test', allowMock: false })).toThrowError(/only available/)
  })

  it('applies Cloudflare Workers runtime constraints', () => {
    const d1 = { prepare: () => ({}) as never, batch: async () => [] }
    expect(issues({ ...production, DATABASE_PROVIDER: 'tidb', DATABASE_URL: 'mysql://u:p@h/db' }, workers()).join()).toMatch(/tidb is not available on Cloudflare Workers/)
    expect(issues({ ...production, DATABASE_PROVIDER: 'd1' }, workers()).join()).toMatch(/D1 binding named DB/)
    expect(issues({ ...production, DATABASE_PROVIDER: 'd1' }, node).join()).toMatch(/only available on Cloudflare Workers/)
    expect(issues({ ...production, DATABASE_PROVIDER: 'sqlite', DATABASE_ALLOW_SQLITE_IN_PRODUCTION: 'true' }, workers()).join()).toMatch(/sqlite is not available on Cloudflare Workers; use d1, cockroachdb or tidb-serverless/)
    expect(issues({ ...production, DATABASE_PROVIDER: 'd1' }, workers({ DB: d1 }))).toEqual([])
  })

  it('accepts Better Auth on Cloudflare Workers with every database that runs there', () => {
    const d1 = { prepare: () => ({}) as never, batch: async () => [] }
    expect(production.AUTH_PROVIDER).toBe('better-auth')
    expect(issues({ ...production, DATABASE_PROVIDER: 'd1' }, workers({ DB: d1 }))).toEqual([])
    expect(issues({ ...production, DATABASE_PROVIDER: 'tidb-serverless', DATABASE_URL: 'mysql://u:p@h/db' }, workers())).toEqual([])
    expect(issues({ ...production, DATABASE_PROVIDER: 'cockroachdb', DATABASE_URL: 'postgresql://u:p@h:26257/db' }, workers())).toEqual([])
    expect(issues({ ...production, DATABASE_PROVIDER: 'cockroachdb', DATABASE_URL: '' }, workers({ HYPERDRIVE: { connectionString: 'postgres://x' } }))).toEqual([])
    expect(issues({ ...production, DATABASE_PROVIDER: 'cockroachdb', DATABASE_URL: '' }, workers()).join()).toMatch(/DATABASE_URL or a HYPERDRIVE binding is required/)
  })

  it('rejects malformed values', () => {
    expect(issues({ ...baseEnv, PORT: '70000' }).join()).toMatch(/PORT/)
    expect(issues({ ...baseEnv, DATABASE_PROVIDER: 'oracle' }).join()).toMatch(/DATABASE_PROVIDER/)
    expect(issues({ ...baseEnv, CORS_ORIGINS: 'not a url' }).join()).toMatch(/invalid origin/)
  })
})
