import type { Env } from '../core/config/env.js'
import { AppError } from '../core/errors/app-error.js'
import type { DatabaseProvider } from '../core/ports/database.js'
import type { StorageProvider } from '../core/ports/storage.js'
import { CockroachDatabase, poolConnector } from './database/cockroachdb.js'
import { defaultTransactionRetry } from './database/retrying.js'
import { SqliteDatabase } from './database/sqlite.js'
import { TidbServerlessDatabase, createServerlessConnection } from './database/tidb-serverless.js'
import { TidbDatabase, createTidbPool } from './database/tidb.js'
import type { PlatformFactory } from './providers.js'
import { LocalStorage } from './storage/local.js'

function required(value: string | undefined, name: string): string {
  if (value === undefined) throw new AppError('MISCONFIGURED', `${name} is required`)
  return value
}

export const nodePlatform: PlatformFactory = {
  database(env: Env): DatabaseProvider {
    const retry = { ...defaultTransactionRetry, maxRetries: env.DATABASE_MAX_RETRIES }
    switch (env.DATABASE_PROVIDER) {
      case 'sqlite':
        return new SqliteDatabase(env.SQLITE_PATH)
      case 'cockroachdb':
        return new CockroachDatabase(poolConnector(required(env.DATABASE_URL, 'DATABASE_URL'), env.DATABASE_POOL_MAX), retry)
      case 'tidb':
        return new TidbDatabase(createTidbPool(required(env.DATABASE_URL, 'DATABASE_URL'), env.DATABASE_POOL_MAX), retry)
      case 'tidb-serverless':
        return new TidbServerlessDatabase(createServerlessConnection(required(env.DATABASE_URL, 'DATABASE_URL')), retry)
      case 'd1':
        throw new AppError('NOT_SUPPORTED', 'd1 is only available on Cloudflare Workers')
    }
  },
  storage(env, _runtime, s3): StorageProvider {
    if (env.STORAGE_PROVIDER === 'local') {
      return new LocalStorage({ directory: env.STORAGE_LOCAL_DIR, publicBaseUrl: env.APP_URL, signingSecret: required(env.STORAGE_SIGNING_SECRET, 'STORAGE_SIGNING_SECRET') })
    }
    const client = s3()
    if (client === null) throw new AppError('MISCONFIGURED', 'S3-compatible storage settings are incomplete')
    return client
  }
}
