import { Module } from 'honestjs'
import { NotesController } from './notes.controller.js'

@Module({ controllers: [NotesController] })
export class NotesModule {}
