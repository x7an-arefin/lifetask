import type { SqlExecutor } from './database.js'

export interface OutboxEmail {
  to: string
  subject: string
  html: string
  category: string
}

export interface OutboxWriter {
  enqueueEmail(message: OutboxEmail): Promise<string>
}

export abstract class OutboxPort {
  abstract forTransaction(tx: SqlExecutor, onEnqueued: (id: string) => void): OutboxWriter
  abstract dispatchAfterCommit(ids: readonly string[]): void
}
