import 'reflect-metadata'
import { serve } from '@hono/node-server'
import { createApp } from './app.js'
import { ConfigError, loadEnv } from './core/config/env.js'
import { errorMessage } from './core/errors/app-error.js'
import { nodeRuntime } from './core/runtime/bindings.js'
import { nodePlatform } from './infrastructure/node-platform.js'
import { createInfrastructure } from './infrastructure/providers.js'

async function main(): Promise<void> {
  const runtime = nodeRuntime()
  const env = loadEnv(process.env, runtime)
  const infrastructure = createInfrastructure(env, runtime, nodePlatform)
  const instance = await createApp(infrastructure)
  const { logger, outbox } = infrastructure

  const server = serve({ fetch: instance.hono.fetch, port: env.PORT, hostname: env.HOST }, (info) => {
    logger.info('server listening', { host: env.HOST, port: info.port, database: infrastructure.database.name, email: infrastructure.email.name, storage: infrastructure.storage.name })
  })

  let polling = false
  const timer =
    env.OUTBOX_POLL_INTERVAL_MS > 0
      ? setInterval(() => {
          if (polling) return
          polling = true
          outbox
            .processDue()
            .catch((error: unknown) => logger.warn('outbox poll failed', { reason: errorMessage(error) }))
            .finally(() => {
              polling = false
            })
        }, env.OUTBOX_POLL_INTERVAL_MS)
      : undefined

  let stopping = false
  const shutdown = (signal: string): void => {
    if (stopping) return
    stopping = true
    logger.info('shutdown requested', { signal })
    if (timer) clearInterval(timer)
    const force = setTimeout(() => process.exit(1), 10_000)
    force.unref()
    server.close(() => {
      instance
        .close()
        .catch((error: unknown) => logger.error('shutdown error', { reason: errorMessage(error) }))
        .finally(() => process.exit(0))
    })
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

main().catch((error: unknown) => {
  const detail = error instanceof ConfigError ? error.issues : [errorMessage(error)]
  console.error(JSON.stringify({ level: 'error', message: 'startup failed', detail }))
  process.exit(1)
})
