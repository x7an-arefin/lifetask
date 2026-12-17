import { Module } from 'honestjs'
import { SharedNotesController } from './shared-notes.controller.js'

@Module({ controllers: [SharedNotesController] })
export class SharedNotesModule {}
