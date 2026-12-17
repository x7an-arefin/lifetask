import { Module } from 'honestjs'
import { SyncDevicesController } from './sync-devices.controller.js'

@Module({ controllers: [SyncDevicesController] })
export class SyncDevicesModule {}
