import { describe, expect, it } from 'vitest'
import { nodeRuntime } from '../../src/core/runtime/bindings.js'
import { RequestScope } from '../../src/core/runtime/request-scope.js'
import { workerRuntime, type WorkerContext } from '../../src/infrastructure/worker-runtime.js'

function deferred(): { promise: Promise<void>; resolve(): void; reject(error: Error): void } {
  let resolve: () => void = () => undefined
  let reject: (error: Error) => void = () => undefined
  const promise = new Promise<void>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

function context(): WorkerContext & { tasks: Promise<unknown>[]; settle(): Promise<void> } {
  const tasks: Promise<unknown>[] = []
  return {
    tasks,
    waitUntil(task) {
      tasks.push(task.catch(() => undefined))
    },
    async settle() {
      for (let index = 0; index < tasks.length; index += 1) await tasks[index]
    }
  }
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

describe('request scope', () => {
  it('creates each resource once and disposes every resource when it closes', async () => {
    const scope = new RequestScope()
    const first = Symbol('first')
    const second = Symbol('second')
    const log: string[] = []
    const make = (name: string) => () => {
      log.push(`create ${name}`)
      return { value: { name }, dispose: async () => void log.push(`dispose ${name}`) }
    }
    const one = scope.resource(first, make('one'))
    expect(scope.resource(first, make('again'))).toBe(one)
    expect(scope.resource(second, make('two'))).toEqual({ name: 'two' })
    expect(scope.open).toBe(true)
    await scope.close()
    expect(scope.open).toBe(false)
    expect(log).toEqual(['create one', 'create two', 'dispose one', 'dispose two'])
    await scope.close()
    expect(log).toHaveLength(4)
  })

  it('keeps resources until background work has finished, including work started late', async () => {
    const scope = new RequestScope()
    const log: string[] = []
    scope.resource(Symbol('pool'), () => ({ value: 1, dispose: async () => void log.push('disposed') }))
    const early = deferred()
    const late = deferred()
    scope.track(early.promise)
    const closing = scope.close()
    await tick()
    expect(log).toEqual([])
    scope.track(late.promise)
    early.resolve()
    await tick()
    expect(log).toEqual([])
    late.reject(new Error('background failure'))
    await closing
    expect(log).toEqual(['disposed'])
  })

  it('disposes the remaining resources when one of them fails to close', async () => {
    const scope = new RequestScope()
    const log: string[] = []
    scope.resource(Symbol('broken'), () => ({ value: 1, dispose: () => Promise.reject(new Error('socket already closed')) }))
    scope.resource(Symbol('healthy'), () => ({ value: 2, dispose: async () => void log.push('healthy disposed') }))
    await expect(scope.close()).resolves.toBeUndefined()
    expect(log).toEqual(['healthy disposed'])
  })
})

describe('worker runtime', () => {
  const key = Symbol('resource')
  let created = 0
  const disposed: number[] = []
  const make = () => {
    created += 1
    const id = created
    return { value: { id }, dispose: async () => void disposed.push(id) }
  }

  it('has no request resources outside a request and on Node.js', () => {
    expect(workerRuntime({}).requestResource(key, make)).toBeNull()
    expect(nodeRuntime().requestResource(key, make)).toBeNull()
  })

  it('shares one resource within a request and never across requests', async () => {
    const runtime = workerRuntime({})
    const seen: Array<{ id: number } | null> = []
    const request = async (pause: Promise<void>): Promise<void> => {
      const worker = context()
      await runtime.handle(worker, async () => {
        seen.push(runtime.requestResource(key, make))
        await pause
        seen.push(runtime.requestResource(key, make))
      })
      await worker.settle()
    }
    const gate = deferred()
    const slow = request(gate.promise)
    await request(Promise.resolve())
    gate.resolve()
    await slow
    const ids = seen.map((entry) => entry?.id)
    expect(ids[0]).toBe(ids[3])
    expect(ids[1]).toBe(ids[2])
    expect(ids[0]).not.toBe(ids[1])
    expect([...disposed].sort()).toEqual([ids[0], ids[1]].sort())
  })

  it('forwards background work to the platform and disposes resources only after it', async () => {
    const runtime = workerRuntime({})
    const worker = context()
    const background = deferred()
    const before = disposed.length
    const response = await runtime.handle(worker, async () => {
      runtime.requestResource(key, make)
      runtime.waitUntil(background.promise)
      return 'response'
    })
    expect(response).toBe('response')
    expect(worker.tasks).toHaveLength(2)
    await tick()
    expect(disposed).toHaveLength(before)
    background.resolve()
    await worker.settle()
    expect(disposed).toHaveLength(before + 1)
  })

  it('disposes resources when the handler throws', async () => {
    const runtime = workerRuntime({})
    const worker = context()
    const before = disposed.length
    await expect(
      runtime.handle(worker, async () => {
        runtime.requestResource(key, make)
        throw new Error('handler failed')
      })
    ).rejects.toThrowError('handler failed')
    await worker.settle()
    expect(disposed).toHaveLength(before + 1)
  })

  it('hands out no resource to code that outlives its request', async () => {
    const runtime = workerRuntime({})
    const worker = context()
    const gate = deferred()
    const createdBefore = created
    let straggler: unknown = 'not run'
    await runtime.handle(worker, async () => {
      runtime.requestResource(key, make)
      void gate.promise.then(() => {
        straggler = runtime.requestResource(key, make)
      })
    })
    await worker.settle()
    gate.resolve()
    await tick()
    expect(straggler).toBeNull()
    expect(created).toBe(createdBefore + 1)
  })

  it('swallows background failures outside a request', async () => {
    const runtime = workerRuntime({})
    runtime.waitUntil(Promise.reject(new Error('nobody is listening')))
    await tick()
  })
})
