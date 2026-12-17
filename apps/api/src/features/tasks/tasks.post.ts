import type { SearchTasksInput, TasksSearchResult } from './tasks.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListTasksInput, Task, TaskAttributes, TaskIdInput, TaskList, UpdateTaskInput } from './tasks.schemas.js'

export const listTasksPost: PostHandlers<ListTasksInput, Task[], TaskList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getTaskPost: PostHandlers<TaskIdInput, Task, Task> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createTaskPost: PostHandlers<TaskAttributes, Task, Task> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/tasks/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateTaskPost: PostHandlers<UpdateTaskInput, Task, Task> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteTaskPost: PostHandlers<TaskIdInput, Task, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchTasksPost: PostHandlers<SearchTasksInput, TasksSearchResult, TasksSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
