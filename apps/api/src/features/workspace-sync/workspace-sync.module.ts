import { Module } from 'honestjs'
import { WorkspaceSyncController } from './workspace-sync.controller.js'

@Module({ controllers: [WorkspaceSyncController] })
export class WorkspaceSyncModule {}
