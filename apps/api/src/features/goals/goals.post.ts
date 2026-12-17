import type { SearchGoalsInput, GoalsSearchResult } from './goals.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListGoalsInput, Goal, GoalAttributes, GoalIdInput, GoalList, UpdateGoalInput } from './goals.schemas.js'

export const listGoalsPost: PostHandlers<ListGoalsInput, Goal[], GoalList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getGoalPost: PostHandlers<GoalIdInput, Goal, Goal> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createGoalPost: PostHandlers<GoalAttributes, Goal, Goal> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/goals/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateGoalPost: PostHandlers<UpdateGoalInput, Goal, Goal> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteGoalPost: PostHandlers<GoalIdInput, Goal, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchGoalsPost: PostHandlers<SearchGoalsInput, GoalsSearchResult, GoalsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
