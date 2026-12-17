import type { SearchTaskSubtasksInput, TaskSubtasksSearchResult } from './task-subtasks.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListTaskSubtasksInput, TaskSubtask, TaskSubtaskAttributes, TaskSubtaskIdInput, TaskSubtaskList, UpdateTaskSubtaskInput } from './task-subtasks.schemas.js'

export const listTaskSubtasksPost: PostHandlers<ListTaskSubtasksInput, TaskSubtask[], TaskSubtaskList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getTaskSubtaskPost: PostHandlers<TaskSubtaskIdInput, TaskSubtask, TaskSubtask> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createTaskSubtaskPost: PostHandlers<TaskSubtaskAttributes, TaskSubtask, TaskSubtask> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/task-subtasks/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateTaskSubtaskPost: PostHandlers<UpdateTaskSubtaskInput, TaskSubtask, TaskSubtask> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteTaskSubtaskPost: PostHandlers<TaskSubtaskIdInput, TaskSubtask, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchTaskSubtasksPost: PostHandlers<SearchTaskSubtasksInput, TaskSubtasksSearchResult, TaskSubtasksSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
