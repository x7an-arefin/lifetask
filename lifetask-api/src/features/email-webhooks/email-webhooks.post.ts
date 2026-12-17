import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { WebhookInput, WebhookResult } from './email-webhooks.schemas.js'

export const emailWebhookPost: PostHandlers<WebhookInput, WebhookResult, WebhookResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
