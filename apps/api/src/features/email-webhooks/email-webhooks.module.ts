import { Module } from 'honestjs'
import { EmailWebhooksController } from './email-webhooks.controller.js'

@Module({ controllers: [EmailWebhooksController] })
export class EmailWebhooksModule {}
