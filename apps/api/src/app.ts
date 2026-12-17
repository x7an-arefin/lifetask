import 'reflect-metadata'
import type { Hono } from 'hono'
import { Application, Container } from 'honestjs'
import { AppModule } from './app.module.js'
import { trustedOrigins } from './core/config/env.js'
import { AppErrorFilter, notFoundResponse, renderError } from './core/http/error-filter.js'
import { BodyLimitMiddleware, CorsMiddleware, RateLimitMiddleware, RequestContextMiddleware, SecurityHeadersMiddleware } from './core/http/middleware.js'
import { registerInfrastructure, type Infrastructure } from './infrastructure/providers.js'

export interface AppInstance {
  app: Application
  hono: Hono
  infrastructure: Infrastructure
  close(): Promise<void>
}

export async function createApp(infrastructure: Infrastructure): Promise<AppInstance> {
  const { env, logger } = infrastructure
  const container = new Container()
  registerInfrastructure(container, infrastructure)
  const { app, hono } = await Application.create(AppModule, {
    container,
    startupGuide: false,
    deprecations: { printPreV1Warning: false },
    strict: { requireRoutes: true },
    components: {
      middleware: [
        new RequestContextMiddleware(logger),
        new SecurityHeadersMiddleware(),
        new CorsMiddleware(trustedOrigins(env)),
        new RateLimitMiddleware(env.RATE_LIMIT_MAX, env.RATE_LIMIT_WINDOW_MS),
        new BodyLimitMiddleware(env.BODY_LIMIT_BYTES, env.STORAGE_MAX_BYTES + 1024)
      ],
      filters: [new AppErrorFilter(logger)]
    },
    onError: (error, context) => renderError(logger, error, context),
    notFound: notFoundResponse
  })
  return {
    app,
    hono,
    infrastructure,
    async close() {
      await infrastructure.monitoring.flush().catch(() => undefined)
      await infrastructure.database.close()
    }
  }
}
