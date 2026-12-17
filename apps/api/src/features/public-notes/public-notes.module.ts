import { Module } from 'honestjs'
import { PublicNotesController } from './public-notes.controller.js'

@Module({ controllers: [PublicNotesController] })
export class PublicNotesModule {}
