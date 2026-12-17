import { Module } from 'honestjs'
import { TaskWorkflowsController } from './task-workflows.controller.js'

@Module({ controllers: [TaskWorkflowsController] })
export class TaskWorkflowsModule {}
