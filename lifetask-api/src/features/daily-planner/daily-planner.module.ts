import { Module } from 'honestjs'
import { DailyPlannerController } from './daily-planner.controller.js'

@Module({ controllers: [DailyPlannerController] })
export class DailyPlannerModule {}
