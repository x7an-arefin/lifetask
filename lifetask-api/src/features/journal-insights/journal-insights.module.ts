import { Module } from 'honestjs'
import { JournalInsightsController } from './journal-insights.controller.js'

@Module({ controllers: [JournalInsightsController] })
export class JournalInsightsModule {}
