import { Module } from 'honestjs'
import { TaskSubtasksController } from './task-subtasks.controller.js'

@Module({ controllers: [TaskSubtasksController] })
export class TaskSubtasksModule {}
