import { Module } from 'honestjs'
import { AreasController } from './areas.controller.js'

@Module({ controllers: [AreasController] })
export class AreasModule {}
