import { Module } from 'honestjs'
import { HabitGroupsController } from './habit-groups.controller.js'

@Module({ controllers: [HabitGroupsController] })
export class HabitGroupsModule {}
