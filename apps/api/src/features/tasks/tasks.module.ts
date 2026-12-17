import { Module } from 'honestjs'
import { TasksController } from './tasks.controller.js'

@Module({ controllers: [TasksController] })
export class TasksModule {}
