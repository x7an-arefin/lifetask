import { z } from 'zod'
import type { AppRuntime } from '../runtime/bindings.js'

const flag = z.enum(['true', 'false']).default('false').transform((value) => value === 'true')
const listOf = (fallback: string) =>
  z
    .string()
    .default(fallback)
    .transform((value) =>
      value
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    )
const optionalText = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value.trim() === '' ? undefined : value.trim()))
const int = (fallback: number, min = 0) => z.coerce.number().int().min(min).default(fallback)

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  APP_NAME: z.string().min(1).default('lifetask-api'),
  APP_URL: z.url().default('http://localhost:3000'),
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  CORS_ORIGINS: listOf(''),
  BODY_LIMIT_BYTES: int(1_048_576, 1),
  RATE_LIMIT_MAX: int(120, 1),
  RATE_LIMIT_WINDOW_MS: int(60_000, 1000),
  REQUEST_TIMEOUT_MS: int(15_000, 100),
  DATABASE_PROVIDER: z.enum(['sqlite', 'cockroachdb', 'tidb', 'tidb-serverless', 'd1']).default('sqlite'),
  DATABASE_URL: optionalText,
  SQLITE_PATH: z.string().min(1).default(':memory:'),
  DATABASE_ALLOW_SQLITE_IN_PRODUCTION: flag,
  DATABASE_POOL_MAX: int(10, 1),
  DATABASE_MAX_RETRIES: int(3, 0),
  AUTH_PROVIDER: z.enum(['better-auth', 'mock']).default('better-auth'),
  AUTH_ALLOW_MOCK: flag,
  AUTH_COOKIE_SAMESITE: z.enum(['lax', 'none']).optional(),
  BETTER_AUTH_SECRET: optionalText,
  INTERNAL_MCP_SECRET: optionalText,
  EMAIL_PROVIDER: z.enum(['plunk', 'console', 'disabled']).default('console'),
  EMAIL_FROM: optionalText,
  PLUNK_API_KEY: optionalText,
  PLUNK_API_URL: z.url().default('https://next-api.useplunk.com'),
  PLUNK_WEBHOOK_SECRET: optionalText,
  EMAIL_MAX_ATTEMPTS: int(5, 1),
  EMAIL_RETRY_BASE_MS: int(30_000, 1),
  EMAIL_RETRY_MAX_MS: int(3_600_000, 1),
  EMAIL_PROCESSING_TIMEOUT_MS: int(300_000, 1000),
  EMAIL_SEND_TIMEOUT_MS: int(10_000, 100),
  OUTBOX_POLL_INTERVAL_MS: int(15_000, 0),
  OUTBOX_BATCH_SIZE: int(20, 1),
  STORAGE_PROVIDER: z.enum(['b2', 'r2', 'local']).default('local'),
  STORAGE_BUCKET: optionalText,
  STORAGE_ENDPOINT: optionalText,
  STORAGE_REGION: optionalText,
  STORAGE_ACCESS_KEY_ID: optionalText,
  STORAGE_SECRET_ACCESS_KEY: optionalText,
  STORAGE_LOCAL_DIR: z.string().min(1).default('.data/storage'),
  STORAGE_SIGNING_SECRET: optionalText,
  STORAGE_MAX_BYTES: int(10_485_760, 1),
  STORAGE_ALLOWED_MIME: listOf('image/png,image/jpeg,application/pdf,text/plain'),
  STORAGE_PRESIGN_TTL_SECONDS: int(300, 1),
  MONITORING_PROVIDER: z.enum(['none', 'otlp', 'newrelic']).default('none'),
  OTLP_ENDPOINT: optionalText,
  OTLP_HEADERS: optionalText,
  NEW_RELIC_LICENSE_KEY: optionalText,
  NEW_RELIC_REGION: z.enum(['us', 'eu', 'jp']).default('us')
})

export type Env = z.infer<typeof envSchema>

export class ConfigError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(`Invalid configuration: ${issues.join('; ')}`)
    this.name = 'ConfigError'
  }
}

const secretSettings = ['BETTER_AUTH_SECRET', 'INTERNAL_MCP_SECRET', 'STORAGE_SIGNING_SECRET', 'PLUNK_API_KEY', 'PLUNK_WEBHOOK_SECRET', 'STORAGE_SECRET_ACCESS_KEY', 'NEW_RELIC_LICENSE_KEY'] as const

const isProduction = (env: Env): boolean => env.NODE_ENV === 'production' || env.NODE_ENV === 'staging'

function databaseIssues(env: Env, runtime: AppRuntime): string[] {
  const issues: string[] = []
  const need = (condition: boolean, message: string): void => {
    if (!condition) issues.push(message)
  }

  if (env.DATABASE_PROVIDER === 'cockroachdb') {
    need(env.DATABASE_URL !== undefined || runtime.bindings.HYPERDRIVE !== undefined, 'DATABASE_URL or a HYPERDRIVE binding is required for cockroachdb')
  }
  if (env.DATABASE_PROVIDER === 'tidb' || env.DATABASE_PROVIDER === 'tidb-serverless') {
    need(env.DATABASE_URL !== undefined, `DATABASE_URL is required for ${env.DATABASE_PROVIDER}`)
  }
  if (env.DATABASE_PROVIDER === 'd1') need(runtime.bindings.DB !== undefined, 'a D1 binding named DB is required for d1')
  if (runtime.name === 'workers') {
    need(env.DATABASE_PROVIDER !== 'sqlite' && env.DATABASE_PROVIDER !== 'tidb', `${env.DATABASE_PROVIDER} is not available on Cloudflare Workers; use d1, cockroachdb or tidb-serverless`)
  } else {
    need(env.DATABASE_PROVIDER !== 'd1', 'd1 is only available on Cloudflare Workers')
  }
  if (isProduction(env)) {
    need(env.DATABASE_PROVIDER !== 'sqlite' || env.DATABASE_ALLOW_SQLITE_IN_PRODUCTION, 'sqlite is refused in production unless DATABASE_ALLOW_SQLITE_IN_PRODUCTION=true')
    need(env.DATABASE_PROVIDER !== 'sqlite' || env.SQLITE_PATH !== ':memory:', 'an in-memory database is refused in production')
  }
  return issues
}

function crossFieldIssues(env: Env, runtime: AppRuntime): string[] {
  const issues = databaseIssues(env, runtime)
  const need = (condition: boolean, message: string): void => {
    if (!condition) issues.push(message)
  }

  if (runtime.name === 'workers') need(env.STORAGE_PROVIDER !== 'local', 'STORAGE_PROVIDER=local is not available on Cloudflare Workers')

  if (env.AUTH_PROVIDER === 'mock') {
    need((env.NODE_ENV === 'development' || env.NODE_ENV === 'test') && env.AUTH_ALLOW_MOCK, 'AUTH_PROVIDER=mock requires NODE_ENV development or test and AUTH_ALLOW_MOCK=true')
  } else {
    need(env.BETTER_AUTH_SECRET !== undefined && env.BETTER_AUTH_SECRET.length >= 32, 'BETTER_AUTH_SECRET must be at least 32 characters')
  }
  if (env.INTERNAL_MCP_SECRET !== undefined) {
    need(env.INTERNAL_MCP_SECRET.length >= 32, 'INTERNAL_MCP_SECRET must be at least 32 characters')
  }

  if (env.EMAIL_PROVIDER === 'plunk') {
    need(env.PLUNK_API_KEY !== undefined, 'PLUNK_API_KEY is required for plunk')
    need(env.EMAIL_FROM !== undefined, 'EMAIL_FROM is required for plunk')
    need(env.PLUNK_WEBHOOK_SECRET !== undefined && env.PLUNK_WEBHOOK_SECRET.length >= 24, 'PLUNK_WEBHOOK_SECRET must be at least 24 characters')
  }

  if (env.STORAGE_PROVIDER === 'b2' || (env.STORAGE_PROVIDER === 'r2' && runtime.bindings.STORAGE === undefined)) {
    need(env.STORAGE_BUCKET !== undefined, 'STORAGE_BUCKET is required')
    need(env.STORAGE_ENDPOINT !== undefined, 'STORAGE_ENDPOINT is required')
    need(env.STORAGE_ACCESS_KEY_ID !== undefined && env.STORAGE_SECRET_ACCESS_KEY !== undefined, 'STORAGE_ACCESS_KEY_ID and STORAGE_SECRET_ACCESS_KEY are required')
  }
  if (env.STORAGE_PROVIDER === 'local') {
    need(env.STORAGE_SIGNING_SECRET !== undefined && env.STORAGE_SIGNING_SECRET.length >= 24, 'STORAGE_SIGNING_SECRET must be at least 24 characters for local storage')
  }

  for (const name of secretSettings) need(!/^replace-with/i.test(env[name] ?? ''), `${name} still has the placeholder value from .env.example`)

  if (env.MONITORING_PROVIDER === 'otlp') need(env.OTLP_ENDPOINT !== undefined, 'OTLP_ENDPOINT is required for otlp monitoring')
  if (env.MONITORING_PROVIDER === 'newrelic') need(env.NEW_RELIC_LICENSE_KEY !== undefined, 'NEW_RELIC_LICENSE_KEY is required for newrelic monitoring')

  if (isProduction(env)) {
    need(env.EMAIL_PROVIDER !== 'console', 'EMAIL_PROVIDER=console is refused in production; use plunk or disabled')
    need(env.STORAGE_PROVIDER !== 'local', 'STORAGE_PROVIDER=local is refused in production')
    need(env.APP_URL.startsWith('https://'), 'APP_URL must use https in production')
    need(env.CORS_ORIGINS.length > 0, 'CORS_ORIGINS must list at least one origin in production')
  }
  need(!env.CORS_ORIGINS.includes('*'), 'CORS_ORIGINS must not contain a wildcard')
  for (const origin of env.CORS_ORIGINS) need(URL.canParse(origin), `CORS_ORIGINS contains an invalid origin`)
  return issues
}

function validated(source: Record<string, string | undefined>, rules: (env: Env) => string[]): Env {
  const parsed = envSchema.safeParse(source)
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`))
  }
  const issues = rules(parsed.data)
  if (issues.length > 0) throw new ConfigError(issues)
  return parsed.data
}

export function loadEnv(source: Record<string, string | undefined>, runtime: AppRuntime): Env {
  return validated(source, (env) => crossFieldIssues(env, runtime))
}

export function loadDatabaseEnv(source: Record<string, string | undefined>, runtime: AppRuntime): Env {
  return validated(source, (env) => databaseIssues(env, runtime))
}

export function trustedOrigins(env: Env): string[] {
  return Array.from(new Set([new URL(env.APP_URL).origin, ...env.CORS_ORIGINS.map((origin) => new URL(origin).origin)]))
}

export function cookieSameSite(env: Env): 'lax' | 'none' {
  if (env.AUTH_COOKIE_SAMESITE) return env.AUTH_COOKIE_SAMESITE
  if (!env.APP_URL.startsWith('https://')) return 'lax'
  const apiHost = new URL(env.APP_URL).hostname.toLowerCase()
  const hasCrossOrigin = env.CORS_ORIGINS.some((origin) => new URL(origin).hostname.toLowerCase() !== apiHost)
  return hasCrossOrigin ? 'none' : 'lax'
}
