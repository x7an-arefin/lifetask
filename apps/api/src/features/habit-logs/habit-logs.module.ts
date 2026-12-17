import { Module } from 'honestjs'
import { HabitLogsController } from './habit-logs.controller.js'

@Module({ controllers: [HabitLogsController] })
export class HabitLogsModule {}
