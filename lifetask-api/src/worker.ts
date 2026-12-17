import 'reflect-metadata'
import { createApp, type AppInstance } from './app.js'
import { loadEnv } from './core/config/env.js'
import type { RuntimeBindings } from './core/runtime/bindings.js'
import { createInfrastructure } from './infrastructure/providers.js'
import { workerPlatform } from './infrastructure/worker-platform.js'
import { workerRuntime, type WorkerContext, type WorkerRuntime } from './infrastructure/worker-runtime.js'

type WorkerEnv = RuntimeBindings & Record<string, unknown>

interface Isolate {
  runtime: WorkerRuntime
  app: Promise<AppInstance>
}

let isolate: Isolate | undefined

function stringsOf(bindings: WorkerEnv): Record<string, string | undefined> {
  const values: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(bindings)) {
    if (typeof value === 'string') values[key] = value
  }
  return values
}

function getIsolate(bindings: WorkerEnv): Isolate {
  if (isolate === undefined) {
    const runtime = workerRuntime(bindings)
    const app = createApp(createInfrastructure(loadEnv(stringsOf(bindings), runtime), runtime, workerPlatform))
    const created: Isolate = { runtime, app }
    app.catch(() => {
      if (isolate === created) isolate = undefined
    })
    isolate = created
  }
  return isolate
}

export default {
  fetch(request: Request, bindings: WorkerEnv, context: WorkerContext): Promise<Response> {
    const { runtime, app } = getIsolate(bindings)
    return runtime.handle(context, async () => (await app).hono.fetch(request, bindings, context as never))
  },
  scheduled(_controller: unknown, bindings: WorkerEnv, context: WorkerContext): void {
    const { runtime, app } = getIsolate(bindings)
    context.waitUntil(runtime.handle(context, async () => (await app).infrastructure.outbox.processDue()))
  }
}
