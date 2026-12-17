import { Module } from 'honestjs'
import { QuickNotesController } from './quick-notes.controller.js'

@Module({ controllers: [QuickNotesController] })
export class QuickNotesModule {}
