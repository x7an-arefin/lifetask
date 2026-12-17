import { Module } from 'honestjs'
import { HabitsController } from './habits.controller.js'

@Module({ controllers: [HabitsController] })
export class HabitsModule {}
