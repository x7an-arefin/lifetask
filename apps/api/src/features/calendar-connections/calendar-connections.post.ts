import type { SearchCalendarConnectionsInput, CalendarConnectionsSearchResult } from './calendar-connections.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListCalendarConnectionsInput, CalendarConnection, CalendarConnectionAttributes, CalendarConnectionIdInput, CalendarConnectionList, UpdateCalendarConnectionInput } from './calendar-connections.schemas.js'

export const listCalendarConnectionsPost: PostHandlers<ListCalendarConnectionsInput, CalendarConnection[], CalendarConnectionList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getCalendarConnectionPost: PostHandlers<CalendarConnectionIdInput, CalendarConnection, CalendarConnection> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createCalendarConnectionPost: PostHandlers<CalendarConnectionAttributes, CalendarConnection, CalendarConnection> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/calendar-connections/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateCalendarConnectionPost: PostHandlers<UpdateCalendarConnectionInput, CalendarConnection, CalendarConnection> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteCalendarConnectionPost: PostHandlers<CalendarConnectionIdInput, CalendarConnection, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchCalendarConnectionsPost: PostHandlers<SearchCalendarConnectionsInput, CalendarConnectionsSearchResult, CalendarConnectionsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
