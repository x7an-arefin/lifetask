import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListUserPreferencesInput, UserPreference, UserPreferenceAttributes, UserPreferenceIdInput, UserPreferenceList, UpdateUserPreferenceInput } from './user-preferences.schemas.js'

export const listUserPreferencesPost: PostHandlers<ListUserPreferencesInput, UserPreference[], UserPreferenceList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getUserPreferencePost: PostHandlers<UserPreferenceIdInput, UserPreference, UserPreference> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createUserPreferencePost: PostHandlers<UserPreferenceAttributes, UserPreference, UserPreference> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/user-preferences/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateUserPreferencePost: PostHandlers<UpdateUserPreferenceInput, UserPreference, UserPreference> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteUserPreferencePost: PostHandlers<UserPreferenceIdInput, UserPreference, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}
