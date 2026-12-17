import { Module } from 'honestjs'
import { WellbeingCheckinsController } from './wellbeing-checkins.controller.js'

@Module({ controllers: [WellbeingCheckinsController] })
export class WellbeingCheckinsModule {}
