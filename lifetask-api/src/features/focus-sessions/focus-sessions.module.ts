import { Module } from 'honestjs'
import { FocusSessionsController } from './focus-sessions.controller.js'

@Module({ controllers: [FocusSessionsController] })
export class FocusSessionsModule {}
