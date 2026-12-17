import { Module } from 'honestjs'
import { SyncChangesController } from './sync-changes.controller.js'

@Module({ controllers: [SyncChangesController] })
export class SyncChangesModule {}
