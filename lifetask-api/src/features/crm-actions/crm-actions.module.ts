import { Module } from 'honestjs'
import { CrmActionsController } from './crm-actions.controller.js'

@Module({ controllers: [CrmActionsController] })
export class CrmActionsModule {}
