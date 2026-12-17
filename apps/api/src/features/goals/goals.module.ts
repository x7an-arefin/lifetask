import { Module } from 'honestjs'
import { GoalsController } from './goals.controller.js'

@Module({ controllers: [GoalsController] })
export class GoalsModule {}
