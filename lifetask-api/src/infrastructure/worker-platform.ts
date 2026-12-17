import type { Env } from '../core/config/env.js'
import { AppError } from '../core/errors/app-error.js'
import type { DatabaseProvider } from '../core/ports/database.js'
import type { StorageProvider } from '../core/ports/storage.js'
import type { AppRuntime } from '../core/runtime/bindings.js'
import { CockroachDatabase, pgDriver, requestScopedConnector, type PgConnector, type PgDriver } from './database/cockroachdb.js'
import { D1Database } from './database/d1.js'
import { defaultTransactionRetry } from './database/retrying.js'
import { TidbServerlessDatabase, createServerlessConnection } from './database/tidb-serverless.js'
import type { PlatformFactory } from './providers.js'
import { R2BindingStorage } from './storage/r2-binding.js'

const requestPoolLimit = 5

export function workerCockroachConnector(env: Env, runtime: AppRuntime, driver: (connectionString: () => string) => PgDriver = pgDriver): PgConnector {
  const connectionString = (): string => {
    const value = runtime.bindings.HYPERDRIVE?.connectionString ?? env.DATABASE_URL
    if (!value) throw new AppError('MISCONFIGURED', 'A HYPERDRIVE binding or DATABASE_URL is required')
    return value
  }
  connectionString()
  return requestScopedConnector(driver(connectionString), Math.min(env.DATABASE_POOL_MAX, requestPoolLimit), runtime)
}

export const workerPlatform: PlatformFactory = {
  database(env: Env, runtime: AppRuntime): DatabaseProvider {
    const retry = { ...defaultTransactionRetry, maxRetries: env.DATABASE_MAX_RETRIES }
    switch (env.DATABASE_PROVIDER) {
      case 'd1':
        if (!runtime.bindings.DB) throw new AppError('MISCONFIGURED', 'The D1 binding DB is missing')
        return new D1Database(runtime.bindings.DB)
      case 'tidb-serverless':
        if (!env.DATABASE_URL) throw new AppError('MISCONFIGURED', 'DATABASE_URL is required')
        return new TidbServerlessDatabase(createServerlessConnection(env.DATABASE_URL), retry)
      case 'cockroachdb':
        return new CockroachDatabase(workerCockroachConnector(env, runtime), retry)
      case 'sqlite':
      case 'tidb':
        throw new AppError('NOT_SUPPORTED', `${env.DATABASE_PROVIDER} is not available on Cloudflare Workers; use d1, cockroachdb or tidb-serverless`)
    }
  },
  storage(env, runtime, s3): StorageProvider {
    const client = s3()
    if (env.STORAGE_PROVIDER === 'r2' && runtime.bindings.STORAGE) return new R2BindingStorage(runtime.bindings.STORAGE, client)
    if (env.STORAGE_PROVIDER === 'local' || client === null) throw new AppError('MISCONFIGURED', 'Storage settings are incomplete for Cloudflare Workers')
    return client
  }
}
