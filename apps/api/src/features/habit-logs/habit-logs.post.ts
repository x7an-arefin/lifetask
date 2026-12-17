import type { SearchHabitLogsInput, HabitLogsSearchResult } from './habit-logs.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListHabitLogsInput, HabitLog, HabitLogAttributes, HabitLogIdInput, HabitLogList, UpdateHabitLogInput } from './habit-logs.schemas.js'

export const listHabitLogsPost: PostHandlers<ListHabitLogsInput, HabitLog[], HabitLogList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getHabitLogPost: PostHandlers<HabitLogIdInput, HabitLog, HabitLog> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createHabitLogPost: PostHandlers<HabitLogAttributes, HabitLog, HabitLog> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/habit-logs/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateHabitLogPost: PostHandlers<UpdateHabitLogInput, HabitLog, HabitLog> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteHabitLogPost: PostHandlers<HabitLogIdInput, HabitLog, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchHabitLogsPost: PostHandlers<SearchHabitLogsInput, HabitLogsSearchResult, HabitLogsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
