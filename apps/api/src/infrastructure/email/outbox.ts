import { AppError, errorMessage } from '../../core/errors/app-error.js'
import { AppLogger } from '../../core/logging/logger.js'
import type { DatabaseProvider, SqlExecutor } from '../../core/ports/database.js'
import { EmailEventStore, EmailProvider, EmailSendError, type DeliveryEvent, type DeliveryEventOutcome } from '../../core/ports/email.js'
import { OutboxPort, type OutboxEmail, type OutboxWriter } from '../../core/ports/outbox.js'
import { CircuitBreaker } from '../../core/resilience/circuit-breaker.js'
import { backoffDelay, type BackoffPolicy } from '../../core/resilience/retry.js'
import { withTimeout } from '../../core/resilience/timeout.js'
import { timingSafeEqualText } from '../../shared/crypto.js'
import { newId } from '../../shared/ids.js'
import type { Clock } from '../../shared/time.js'

export type OutboxStatus = 'pending' | 'processing' | 'provider_accepted' | 'delivered' | 'failed' | 'dead_letter'

export interface OutboxRow {
  id: string
  recipient: string
  subject: string
  html: string
  category: string
  status: OutboxStatus
  attempts: number
  max_attempts: number
  next_attempt_at: number
  locked_at: number | null
  lock_token: string | null
  provider: string | null
  provider_message_id: string | null
  last_error: string | null
  accepted_at: number | null
  delivered_at: number | null
}

export interface OutboxOptions {
  from: string
  maxAttempts: number
  backoff: BackoffPolicy
  processingTimeoutMs: number
  sendTimeoutMs: number
  batchSize: number
  webhookSecret: string | null
}

export interface OutboxRunSummary {
  recovered: number
  claimed: number
  accepted: number
  retried: number
  failed: number
  deadLettered: number
  skipped: number
}

type RawRow = Record<string, unknown>

function numeric(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value)
}

function text(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value)
}

function mapRow(row: RawRow): OutboxRow {
  return {
    id: String(row.id),
    recipient: String(row.recipient),
    subject: String(row.subject),
    html: String(row.html),
    category: String(row.category),
    status: String(row.status) as OutboxStatus,
    attempts: Number(row.attempts),
    max_attempts: Number(row.max_attempts),
    next_attempt_at: Number(row.next_attempt_at),
    locked_at: numeric(row.locked_at),
    lock_token: text(row.lock_token),
    provider: text(row.provider),
    provider_message_id: text(row.provider_message_id),
    last_error: text(row.last_error),
    accepted_at: numeric(row.accepted_at),
    delivered_at: numeric(row.delivered_at)
  }
}

export class EmailOutbox extends OutboxPort {
  private readonly breaker: CircuitBreaker

  constructor(
    private readonly database: DatabaseProvider,
    private readonly provider: EmailProvider,
    private readonly clock: Clock,
    private readonly logger: AppLogger,
    private readonly options: OutboxOptions,
    private readonly schedule: (task: Promise<unknown>) => void,
    private readonly random: () => number = Math.random
  ) {
    super()
    this.breaker = new CircuitBreaker({ name: `email:${provider.name}`, failureThreshold: 5, resetAfterMs: 30_000, now: () => clock.now() })
  }

  forTransaction(tx: SqlExecutor, onEnqueued: (id: string) => void): OutboxWriter {
    return {
      enqueueEmail: async (message: OutboxEmail) => {
        const id = newId()
        const now = this.clock.now()
        await tx.query(
          'INSERT INTO email_outbox (id, recipient, subject, html, category, status, attempts, max_attempts, next_attempt_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)',
          [id, message.to, message.subject, message.html, message.category, 'pending', this.options.maxAttempts, now, now, now]
        )
        onEnqueued(id)
        return id
      }
    }
  }

  dispatchAfterCommit(ids: readonly string[]): void {
    this.schedule(
      this.processIds(ids).catch((error: unknown) => {
        this.logger.warn('post-commit outbox dispatch failed', { reason: errorMessage(error) })
      })
    )
  }

  async get(id: string): Promise<OutboxRow | null> {
    const result = await this.database.query<RawRow>('SELECT * FROM email_outbox WHERE id = ?', [id])
    const row = result.rows[0]
    return row ? mapRow(row) : null
  }

  async recoverStale(): Promise<number> {
    const now = this.clock.now()
    const result = await this.database.query(
      "UPDATE email_outbox SET status = 'pending', locked_at = NULL, lock_token = NULL, updated_at = ? WHERE status = 'processing' AND locked_at < ?",
      [now, now - this.options.processingTimeoutMs]
    )
    return Math.max(0, result.rowCount)
  }

  async processDue(limit: number = this.options.batchSize): Promise<OutboxRunSummary> {
    const summary = emptySummary()
    summary.recovered = await this.recoverStale()
    const due = await this.database.query<{ id: string }>("SELECT id FROM email_outbox WHERE status = 'pending' AND next_attempt_at <= ? ORDER BY next_attempt_at ASC LIMIT ?", [
      this.clock.now(),
      limit
    ])
    await this.processIds(
      due.rows.map((row) => String(row.id)),
      summary
    )
    return summary
  }

  async processIds(ids: readonly string[], summary: OutboxRunSummary = emptySummary()): Promise<OutboxRunSummary> {
    for (const id of ids) {
      if (this.breaker.state === 'open') {
        summary.skipped += 1
        continue
      }
      await this.processOne(id, summary)
    }
    return summary
  }

  private async processOne(id: string, summary: OutboxRunSummary): Promise<void> {
    const token = newId()
    const now = this.clock.now()
    const claim = await this.database.query(
      "UPDATE email_outbox SET status = 'processing', locked_at = ?, lock_token = ?, attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'pending' AND next_attempt_at <= ?",
      [now, token, now, id, now]
    )
    if (claim.rowCount !== 1) {
      summary.skipped += 1
      return
    }
    summary.claimed += 1
    const row = await this.get(id)
    if (row === null) return
    try {
      const accepted = await this.breaker.execute(() =>
        withTimeout('email send', this.options.sendTimeoutMs, (signal) =>
          this.provider.send({ to: row.recipient, from: this.options.from, subject: row.subject, html: row.html }, { idempotencyKey: row.id, signal })
        )
      )
      await this.markAccepted(id, token, accepted.providerMessageId)
      summary.accepted += 1
    } catch (error) {
      const kind = error instanceof EmailSendError ? error.kind : 'transient'
      const reason = errorMessage(error).slice(0, 480)
      if (kind === 'duplicate') {
        await this.markAccepted(id, token, null)
        summary.accepted += 1
      } else if (kind === 'permanent') {
        await this.finish(id, token, 'failed', reason)
        summary.failed += 1
      } else if (row.attempts >= row.max_attempts) {
        await this.finish(id, token, 'dead_letter', reason)
        summary.deadLettered += 1
      } else {
        const nextAttempt = this.clock.now() + backoffDelay(row.attempts, this.options.backoff, this.random)
        await this.database.query(
          "UPDATE email_outbox SET status = 'pending', next_attempt_at = ?, last_error = ?, locked_at = NULL, lock_token = NULL, updated_at = ? WHERE id = ? AND lock_token = ?",
          [nextAttempt, reason, this.clock.now(), id, token]
        )
        summary.retried += 1
      }
    }
  }

  private async markAccepted(id: string, token: string, providerMessageId: string | null): Promise<void> {
    const now = this.clock.now()
    await this.database.query(
      "UPDATE email_outbox SET status = 'provider_accepted', provider = ?, provider_message_id = COALESCE(?, provider_message_id), accepted_at = ?, last_error = NULL, locked_at = NULL, lock_token = NULL, updated_at = ? WHERE id = ? AND lock_token = ?",
      [this.provider.name, providerMessageId, now, now, id, token]
    )
  }

  private async finish(id: string, token: string, status: 'failed' | 'dead_letter', reason: string): Promise<void> {
    await this.database.query('UPDATE email_outbox SET status = ?, last_error = ?, locked_at = NULL, lock_token = NULL, updated_at = ? WHERE id = ? AND lock_token = ?', [
      status,
      reason,
      this.clock.now(),
      id,
      token
    ])
  }

  eventStore(): EmailEventStore {
    return new OutboxEventStore(this.database, this.clock, this.options.webhookSecret)
  }
}

function emptySummary(): OutboxRunSummary {
  return { recovered: 0, claimed: 0, accepted: 0, retried: 0, failed: 0, deadLettered: 0, skipped: 0 }
}

class OutboxEventStore extends EmailEventStore {
  constructor(
    private readonly database: DatabaseProvider,
    private readonly clock: Clock,
    private readonly secret: string | null
  ) {
    super()
  }

  async verifyWebhookSecret(presented: string | null): Promise<boolean> {
    if (this.secret === null || presented === null) return false
    return timingSafeEqualText(presented, this.secret)
  }

  async hasEvent(reader: SqlExecutor, key: string): Promise<boolean> {
    const result = await reader.query('SELECT event_key FROM email_events WHERE event_key = ?', [key])
    return result.rows.length > 0
  }

  async applyEvent(tx: SqlExecutor, event: DeliveryEvent): Promise<DeliveryEventOutcome> {
    const now = this.clock.now()
    const found = await tx.query<RawRow>('SELECT id, status FROM email_outbox WHERE provider_message_id = ?', [event.providerMessageId])
    const row = found.rows[0]
    const outboxId = row ? String(row.id) : null
    try {
      await tx.query('INSERT INTO email_events (event_key, outbox_id, event_type, provider_message_id, received_at) VALUES (?, ?, ?, ?, ?)', [
        event.key,
        outboxId,
        event.type,
        event.providerMessageId,
        now
      ])
    } catch (error) {
      if (this.database.isUniqueViolation(error)) throw new AppError('CONFLICT', 'The event was already processed', { cause: error })
      throw error
    }
    if (outboxId === null || row === undefined) return { matched: false, status: null }
    const current = String(row.status) as OutboxStatus
    if (event.type === 'delivery' && current !== 'delivered') {
      await tx.query("UPDATE email_outbox SET status = 'delivered', delivered_at = ?, updated_at = ? WHERE id = ?", [event.occurredAt, now, outboxId])
      return { matched: true, status: 'delivered' }
    }
    if ((event.type === 'bounce' && event.permanent) || event.type === 'complaint') {
      await tx.query("UPDATE email_outbox SET status = 'failed', last_error = ?, updated_at = ? WHERE id = ?", [`provider reported ${event.type}`, now, outboxId])
      return { matched: true, status: 'failed' }
    }
    return { matched: true, status: current }
  }
}
