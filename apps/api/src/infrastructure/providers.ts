import type { Container } from 'honestjs'
import { AppConfig } from '../core/config/app-config.js'
import { cookieSameSite, trustedOrigins, type Env } from '../core/config/env.js'
import { AppLogger } from '../core/logging/logger.js'
import { AuthenticationProvider } from '../core/ports/auth.js'
import { BackgroundTasks } from '../core/ports/background.js'
import { DatabaseProvider } from '../core/ports/database.js'
import { EmailEventStore, EmailProvider } from '../core/ports/email.js'
import { MonitoringProvider } from '../core/ports/monitoring.js'
import { OutboxPort } from '../core/ports/outbox.js'
import { StorageProvider } from '../core/ports/storage.js'
import type { AppRuntime } from '../core/runtime/bindings.js'
import { Clock, SystemClock } from '../shared/time.js'
import { BetterAuthProvider } from './auth/better-auth.js'
import { MockAuthProvider } from './auth/mock.js'
import { ConsoleEmailProvider } from './email/console.js'
import { DisabledEmailProvider } from './email/disabled.js'
import { EmailOutbox } from './email/outbox.js'
import { PlunkEmailProvider } from './email/plunk.js'
import { createNewRelicMonitoring } from './monitoring/newrelic.js'
import { NoopMonitoring } from './monitoring/noop.js'
import { OtlpMonitoring, parseHeaderList } from './monitoring/otlp.js'
import { S3CompatibleStorage } from './storage/s3-compatible.js'

export interface PlatformFactory {
  database(env: Env, runtime: AppRuntime): DatabaseProvider
  storage(env: Env, runtime: AppRuntime, s3: () => S3CompatibleStorage | null): StorageProvider
}

export interface Infrastructure {
  env: Env
  runtime: AppRuntime
  logger: AppLogger
  clock: Clock
  background: BackgroundTasks
  database: DatabaseProvider
  auth: AuthenticationProvider
  email: EmailProvider
  outbox: EmailOutbox
  storage: StorageProvider
  monitoring: MonitoringProvider
}

export type InfrastructureOverrides = Partial<Pick<Infrastructure, 'logger' | 'clock' | 'database' | 'auth' | 'email' | 'storage' | 'monitoring'>>

class RuntimeBackgroundTasks extends BackgroundTasks {
  constructor(private readonly runtime: AppRuntime) {
    super()
  }

  schedule(task: Promise<unknown>): void {
    this.runtime.waitUntil(task)
  }
}

function selectEmail(env: Env, logger: AppLogger): EmailProvider {
  switch (env.EMAIL_PROVIDER) {
    case 'plunk':
      return new PlunkEmailProvider({ apiKey: env.PLUNK_API_KEY ?? '', apiUrl: env.PLUNK_API_URL })
    case 'console':
      return new ConsoleEmailProvider(logger)
    case 'disabled':
      return new DisabledEmailProvider()
  }
}

function selectMonitoring(env: Env, schedule: (task: Promise<unknown>) => void): MonitoringProvider {
  const shared = { serviceName: env.APP_NAME, environment: env.NODE_ENV, schedule }
  switch (env.MONITORING_PROVIDER) {
    case 'none':
      return new NoopMonitoring()
    case 'otlp':
      return new OtlpMonitoring({ ...shared, name: 'otlp', endpoint: env.OTLP_ENDPOINT ?? '', headers: parseHeaderList(env.OTLP_HEADERS) })
    case 'newrelic':
      return createNewRelicMonitoring(env.NEW_RELIC_LICENSE_KEY ?? '', env.NEW_RELIC_REGION, shared)
  }
}

function selectAuth(env: Env, database: DatabaseProvider): AuthenticationProvider {
  switch (env.AUTH_PROVIDER) {
    case 'mock':
      return new MockAuthProvider({ environment: env.NODE_ENV, allowMock: env.AUTH_ALLOW_MOCK })
    case 'better-auth':
      return new BetterAuthProvider({
        appName: env.APP_NAME,
        baseUrl: env.APP_URL,
        secret: env.BETTER_AUTH_SECRET ?? '',
        database: database.authDatabase(),
        trustedOrigins: trustedOrigins(env),
        secureCookies: env.APP_URL.startsWith('https://'),
        cookieSameSite: cookieSameSite(env)
      })
  }
}

function s3From(env: Env): S3CompatibleStorage | null {
  if (!env.STORAGE_BUCKET || !env.STORAGE_ENDPOINT || !env.STORAGE_ACCESS_KEY_ID || !env.STORAGE_SECRET_ACCESS_KEY) return null
  return new S3CompatibleStorage({
    name: env.STORAGE_PROVIDER === 'r2' ? 'r2' : 'b2',
    endpoint: env.STORAGE_ENDPOINT,
    bucket: env.STORAGE_BUCKET,
    region: env.STORAGE_REGION ?? (env.STORAGE_PROVIDER === 'r2' ? 'auto' : 'us-east-1'),
    accessKeyId: env.STORAGE_ACCESS_KEY_ID,
    secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY
  })
}

export function createInfrastructure(env: Env, runtime: AppRuntime, platform: PlatformFactory, overrides: InfrastructureOverrides = {}): Infrastructure {
  const logger = overrides.logger ?? new AppLogger(env.LOG_LEVEL, { service: env.APP_NAME, environment: env.NODE_ENV })
  const clock = overrides.clock ?? new SystemClock()
  const background = new RuntimeBackgroundTasks(runtime)
  const database = overrides.database ?? platform.database(env, runtime)
  const auth = overrides.auth ?? selectAuth(env, database)
  const email = overrides.email ?? selectEmail(env, logger)
  const storage = overrides.storage ?? platform.storage(env, runtime, () => s3From(env))
  const monitoring = overrides.monitoring ?? selectMonitoring(env, (task) => background.schedule(task))
  const outbox = new EmailOutbox(
    database,
    email,
    clock,
    logger,
    {
      from: env.EMAIL_FROM ?? 'no-reply@localhost',
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      backoff: { baseMs: env.EMAIL_RETRY_BASE_MS, maxMs: env.EMAIL_RETRY_MAX_MS, jitter: 0.2 },
      processingTimeoutMs: env.EMAIL_PROCESSING_TIMEOUT_MS,
      sendTimeoutMs: env.EMAIL_SEND_TIMEOUT_MS,
      batchSize: env.OUTBOX_BATCH_SIZE,
      webhookSecret: env.PLUNK_WEBHOOK_SECRET ?? null
    },
    (task) => background.schedule(task)
  )
  return { env, runtime, logger, clock, background, database, auth, email, outbox, storage, monitoring }
}

type Token<T> = abstract new (...args: never[]) => T

function provide<T>(container: Container, token: Token<T>, instance: T): void {
  container.register(token as unknown as new (...args: unknown[]) => T, instance)
}

export function registerInfrastructure(container: Container, infrastructure: Infrastructure): void {
  provide(container, AppConfig, new AppConfig(infrastructure.env))
  provide(container, AppLogger, infrastructure.logger)
  provide(container, Clock, infrastructure.clock)
  provide(container, BackgroundTasks, infrastructure.background)
  provide(container, DatabaseProvider, infrastructure.database)
  provide(container, AuthenticationProvider, infrastructure.auth)
  provide(container, EmailProvider, infrastructure.email)
  provide(container, OutboxPort, infrastructure.outbox)
  provide(container, EmailEventStore, infrastructure.outbox.eventStore())
  provide(container, StorageProvider, infrastructure.storage)
  provide(container, MonitoringProvider, infrastructure.monitoring)
}
