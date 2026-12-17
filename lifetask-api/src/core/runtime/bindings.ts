import type { ScopedResource } from './request-scope.js'

export interface D1ResultLike<T = Record<string, unknown>> {
  results?: T[]
  success: boolean
  meta?: { changes?: number; rows_written?: number }
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike
  all<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>
  run<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>
}

export interface D1DatabaseLike {
  prepare(sql: string): D1PreparedStatementLike
  batch<T = Record<string, unknown>>(statements: D1PreparedStatementLike[]): Promise<D1ResultLike<T>[]>
}

export interface R2ObjectLike {
  key: string
  size: number
  etag: string
  httpMetadata?: { contentType?: string }
}

export interface R2ObjectBodyLike extends R2ObjectLike {
  arrayBuffer(): Promise<ArrayBuffer>
}

export interface R2BucketLike {
  put(key: string, value: ArrayBuffer | Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<R2ObjectLike | null>
  get(key: string): Promise<R2ObjectBodyLike | null>
  head(key: string): Promise<R2ObjectLike | null>
  delete(key: string): Promise<void>
}

export interface HyperdriveLike {
  connectionString: string
}

export interface RuntimeBindings {
  DB?: D1DatabaseLike
  STORAGE?: R2BucketLike
  HYPERDRIVE?: HyperdriveLike
}

export interface AppRuntime {
  name: 'node' | 'workers'
  bindings: RuntimeBindings
  waitUntil(task: Promise<unknown>): void
  requestResource<T>(key: symbol, create: () => ScopedResource<T>): T | null
}

export function nodeRuntime(): AppRuntime {
  return {
    name: 'node',
    bindings: {},
    waitUntil(task) {
      task.catch(() => undefined)
    },
    requestResource() {
      return null
    }
  }
}
