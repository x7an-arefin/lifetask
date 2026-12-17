import { Module } from 'honestjs'
import { NotebooksController } from './notebooks.controller.js'

@Module({ controllers: [NotebooksController] })
export class NotebooksModule {}
