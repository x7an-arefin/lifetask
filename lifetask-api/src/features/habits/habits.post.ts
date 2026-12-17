import type { SearchHabitsInput, HabitsSearchResult } from './habits.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListHabitsInput, Habit, HabitAttributes, HabitIdInput, HabitList, UpdateHabitInput } from './habits.schemas.js'

export const listHabitsPost: PostHandlers<ListHabitsInput, Habit[], HabitList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getHabitPost: PostHandlers<HabitIdInput, Habit, Habit> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createHabitPost: PostHandlers<HabitAttributes, Habit, Habit> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/habits/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateHabitPost: PostHandlers<UpdateHabitInput, Habit, Habit> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteHabitPost: PostHandlers<HabitIdInput, Habit, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchHabitsPost: PostHandlers<SearchHabitsInput, HabitsSearchResult, HabitsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
