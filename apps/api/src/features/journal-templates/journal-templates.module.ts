import { Module } from 'honestjs'
import { JournalTemplatesController } from './journal-templates.controller.js'

@Module({ controllers: [JournalTemplatesController] })
export class JournalTemplatesModule {}
