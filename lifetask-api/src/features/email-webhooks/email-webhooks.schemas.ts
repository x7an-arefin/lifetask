import { z } from 'zod'
import type { DeliveryEvent, DeliveryEventType } from '../../core/ports/email.js'

export const webhookEventNames = ['sent', 'delivery', 'bounce', 'complaint'] as const

export const webhookParamsSchema = z.object({ event: z.enum(webhookEventNames) })

export const webhookPayloadSchema = z.object({
  execution: z.object({ id: z.string().min(1).max(120) }),
  event: z.object({
    emailId: z.string().min(1).max(120),
    sentAt: z.string().optional(),
    deliveredAt: z.string().optional(),
    bouncedAt: z.string().optional(),
    complainedAt: z.string().optional(),
    bounceType: z.string().optional()
  })
})

export type WebhookPayload = z.infer<typeof webhookPayloadSchema>

export interface WebhookInput {
  event: DeliveryEvent
  duplicate: boolean
}

export interface WebhookResult {
  accepted: true
  duplicate: boolean
  matched: boolean
  status: string | null
}

const timestampField: Record<DeliveryEventType, 'sentAt' | 'deliveredAt' | 'bouncedAt' | 'complainedAt'> = {
  sent: 'sentAt',
  delivery: 'deliveredAt',
  bounce: 'bouncedAt',
  complaint: 'complainedAt'
}

export function toDeliveryEvent(type: DeliveryEventType, payload: WebhookPayload, receivedAt: number): DeliveryEvent | null {
  const stamp = payload.event[timestampField[type]]
  const foreign = Object.entries(timestampField).some(([other, field]) => other !== type && payload.event[field] !== undefined)
  if (foreign) return null
  if (stamp === undefined && type !== 'bounce') return null
  const parsed = stamp === undefined ? receivedAt : Date.parse(stamp)
  if (Number.isNaN(parsed)) return null
  return {
    key: `plunk:${type}:${payload.execution.id}`,
    type,
    providerMessageId: payload.event.emailId,
    occurredAt: parsed,
    permanent: type !== 'bounce' || payload.event.bounceType === 'Permanent'
  }
}
