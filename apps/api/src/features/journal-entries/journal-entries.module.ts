import { Module } from 'honestjs'
import { JournalEntriesController } from './journal-entries.controller.js'

@Module({ controllers: [JournalEntriesController] })
export class JournalEntriesModule {}
