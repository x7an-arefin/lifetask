import { AsyncLocalStorage } from 'node:async_hooks'
import type { AppRuntime, RuntimeBindings } from '../core/runtime/bindings.js'
import { RequestScope } from '../core/runtime/request-scope.js'

export interface WorkerContext {
  waitUntil(task: Promise<unknown>): void
}

export interface WorkerRuntime extends AppRuntime {
  handle<T>(context: WorkerContext, work: () => Promise<T>): Promise<T>
}

interface RequestState {
  context: WorkerContext
  scope: RequestScope
}

export function workerRuntime(bindings: RuntimeBindings): WorkerRuntime {
  const requests = new AsyncLocalStorage<RequestState>()
  return {
    name: 'workers',
    bindings,
    waitUntil(task) {
      const state = requests.getStore()
      if (state === undefined) {
        task.catch(() => undefined)
        return
      }
      state.scope.track(task)
      state.context.waitUntil(task)
    },
    requestResource(key, create) {
      const state = requests.getStore()
      return state !== undefined && state.scope.open ? state.scope.resource(key, create) : null
    },
    async handle(context, work) {
      const state: RequestState = { context, scope: new RequestScope() }
      try {
        return await requests.run(state, work)
      } finally {
        context.waitUntil(state.scope.close())
      }
    }
  }
}
