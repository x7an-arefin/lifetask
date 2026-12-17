import { Module } from 'honestjs'
import { IntegrationsController } from './integrations.controller.js'

@Module({ controllers: [IntegrationsController] })
export class IntegrationsModule {}
