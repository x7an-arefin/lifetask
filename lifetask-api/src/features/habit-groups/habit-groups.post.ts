import type { SearchHabitGroupsInput, HabitGroupsSearchResult } from './habit-groups.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListHabitGroupsInput, HabitGroup, HabitGroupAttributes, HabitGroupIdInput, HabitGroupList, UpdateHabitGroupInput } from './habit-groups.schemas.js'

export const listHabitGroupsPost: PostHandlers<ListHabitGroupsInput, HabitGroup[], HabitGroupList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getHabitGroupPost: PostHandlers<HabitGroupIdInput, HabitGroup, HabitGroup> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createHabitGroupPost: PostHandlers<HabitGroupAttributes, HabitGroup, HabitGroup> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/habit-groups/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateHabitGroupPost: PostHandlers<UpdateHabitGroupInput, HabitGroup, HabitGroup> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteHabitGroupPost: PostHandlers<HabitGroupIdInput, HabitGroup, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchHabitGroupsPost: PostHandlers<SearchHabitGroupsInput, HabitGroupsSearchResult, HabitGroupsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
