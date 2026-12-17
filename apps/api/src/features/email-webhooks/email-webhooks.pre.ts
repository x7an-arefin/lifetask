import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import type { EmailEventStore } from '../../core/ports/email.js'
import { toDeliveryEvent, webhookParamsSchema, webhookPayloadSchema, type WebhookInput } from './email-webhooks.schemas.js'

function presentedSecret(headers: Headers): string | null {
  const authorization = headers.get('authorization')
  if (authorization !== null && authorization.toLowerCase().startsWith('bearer ')) return authorization.slice(7).trim()
  return headers.get('x-webhook-secret')
}

export function preEmailWebhook(events: EmailEventStore) {
  return async (context: PreContext): Promise<PreResult<WebhookInput>> => {
    if (!(await events.verifyWebhookSecret(presentedSecret(context.raw.headers)))) {
      return preFail('UNAUTHENTICATED', 'Webhook authentication failed', 401)
    }
    const params = webhookParamsSchema.safeParse(context.raw.params)
    if (!params.success) return preFail('NOT_FOUND', 'Unknown webhook event', 404)
    const payload = webhookPayloadSchema.safeParse(context.raw.body)
    if (!payload.success) return preFail('VALIDATION_FAILED', 'Unexpected webhook payload', 400)
    const event = toDeliveryEvent(params.data.event, payload.data, context.request.receivedAt)
    if (event === null) return preFail('VALIDATION_FAILED', `Payload does not describe an email.${params.data.event} event`, 400)
    return preOk({ event, duplicate: await events.hasEvent(context.reader, event.key) })
  }
}
