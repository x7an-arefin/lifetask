import type { SearchFocusSessionsInput, FocusSessionsSearchResult } from './focus-sessions.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListFocusSessionsInput, FocusSession, FocusSessionAttributes, FocusSessionIdInput, FocusSessionList, UpdateFocusSessionInput } from './focus-sessions.schemas.js'

export const listFocusSessionsPost: PostHandlers<ListFocusSessionsInput, FocusSession[], FocusSessionList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getFocusSessionPost: PostHandlers<FocusSessionIdInput, FocusSession, FocusSession> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createFocusSessionPost: PostHandlers<FocusSessionAttributes, FocusSession, FocusSession> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/focus-sessions/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateFocusSessionPost: PostHandlers<UpdateFocusSessionInput, FocusSession, FocusSession> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteFocusSessionPost: PostHandlers<FocusSessionIdInput, FocusSession, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchFocusSessionsPost: PostHandlers<SearchFocusSessionsInput, FocusSessionsSearchResult, FocusSessionsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
