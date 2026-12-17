import { Module } from 'honestjs'
import { HabitAnalyticsController } from './habit-analytics.controller.js'

@Module({ controllers: [HabitAnalyticsController] })
export class HabitAnalyticsModule {}
