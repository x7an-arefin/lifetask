import { Module } from 'honestjs'
import { TimeBlocksController } from './time-blocks.controller.js'

@Module({ controllers: [TimeBlocksController] })
export class TimeBlocksModule {}
