import type { SqlExecutor } from './database.js'

export interface EmailMessage {
  to: string
  from: string
  subject: string
  html: string
}

export interface EmailSendOptions {
  idempotencyKey: string
  signal?: AbortSignal
}

export interface EmailAccepted {
  providerMessageId: string | null
  providerStatus: string
}

export type EmailFailureKind = 'transient' | 'permanent' | 'duplicate'

export class EmailSendError extends Error {
  constructor(
    readonly kind: EmailFailureKind,
    message: string,
    readonly providerCode: string | null = null
  ) {
    super(message)
    this.name = 'EmailSendError'
  }
}

export interface EmailProviderHealth {
  state: 'ready' | 'disabled' | 'misconfigured'
  detail: string
}

export abstract class EmailProvider {
  abstract readonly name: string
  abstract readonly confirmsDelivery: boolean
  abstract send(message: EmailMessage, options: EmailSendOptions): Promise<EmailAccepted>
  abstract health(): EmailProviderHealth
}

export type DeliveryEventType = 'sent' | 'delivery' | 'bounce' | 'complaint'

export interface DeliveryEvent {
  key: string
  type: DeliveryEventType
  providerMessageId: string
  occurredAt: number
  permanent: boolean
}

export interface DeliveryEventOutcome {
  matched: boolean
  status: string | null
}

export abstract class EmailEventStore {
  abstract hasEvent(reader: SqlExecutor, key: string): Promise<boolean>
  abstract applyEvent(tx: SqlExecutor, event: DeliveryEvent): Promise<DeliveryEventOutcome>
  abstract verifyWebhookSecret(presented: string | null): Promise<boolean>
}
