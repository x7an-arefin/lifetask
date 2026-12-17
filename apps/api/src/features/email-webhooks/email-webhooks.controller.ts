import type { Context } from 'hono'
import { Controller, Ctx, Post } from 'honestjs'
import { controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import { EmailEventStore } from '../../core/ports/email.js'
import { emailWebhookPost } from './email-webhooks.post.js'
import { preEmailWebhook } from './email-webhooks.pre.js'
import type { WebhookInput, WebhookResult } from './email-webhooks.schemas.js'

@Controller('webhooks/plunk')
export class EmailWebhooksController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly events: EmailEventStore
  ) {}

  private readonly receiveOperation: OperationDefinition<WebhookInput, WebhookResult, WebhookResult> = {
    name: 'email-webhooks.receive',
    mode: 'write',
    security: { auth: 'public' },
    pre: (context) => preEmailWebhook(this.events)(context),
    controller: (context) => this.apply(context),
    post: emailWebhookPost
  }

  /**
   * @openapi
   * /webhooks/plunk/{event}:
   *   post:
   *     tags: [Email webhooks]
   *     summary: Receive a Plunk workflow webhook; only email.delivery marks a message delivered
   *     security:
   *       - webhookSecret: []
   *     parameters:
   *       - in: path
   *         name: event
   *         required: true
   *         schema:
   *           type: string
   *           enum: [sent, delivery, bounce, complaint]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [execution, event]
   *             properties:
   *               execution:
   *                 type: object
   *                 required: [id]
   *                 properties:
   *                   id:
   *                     type: string
   *               event:
   *                 type: object
   *                 required: [emailId]
   *                 properties:
   *                   emailId:
   *                     type: string
   *                   deliveredAt:
   *                     type: string
   *                     format: date-time
   *     responses:
   *       200:
   *         description: The event was accepted or recognised as a duplicate
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   type: object
   *                   required: [accepted, duplicate, matched]
   *                   properties:
   *                     accepted:
   *                       type: boolean
   *                     duplicate:
   *                       type: boolean
   *                     matched:
   *                       type: boolean
   *                     status:
   *                       type: [string, 'null']
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   *       409:
   *         $ref: '#/components/responses/Conflict'
   */
  @Post(':event')
  receive(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.receiveOperation)
  }

  private async apply(context: ControllerContext<WebhookInput>): Promise<ControllerResult<WebhookResult>> {
    if (context.input.duplicate) return controllerOk({ accepted: true, duplicate: true, matched: false, status: null })
    const outcome = await this.events.applyEvent(context.db, context.input.event)
    return controllerOk({ accepted: true, duplicate: false, matched: outcome.matched, status: outcome.status })
  }
}
