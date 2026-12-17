import type { SearchCalendarEventsInput, CalendarEventsSearchResult } from './calendar-events.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListCalendarEventsInput, CalendarEvent, CalendarEventAttributes, CalendarEventIdInput, CalendarEventList, UpdateCalendarEventInput } from './calendar-events.schemas.js'

export const listCalendarEventsPost: PostHandlers<ListCalendarEventsInput, CalendarEvent[], CalendarEventList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getCalendarEventPost: PostHandlers<CalendarEventIdInput, CalendarEvent, CalendarEvent> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createCalendarEventPost: PostHandlers<CalendarEventAttributes, CalendarEvent, CalendarEvent> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/calendar-events/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateCalendarEventPost: PostHandlers<UpdateCalendarEventInput, CalendarEvent, CalendarEvent> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteCalendarEventPost: PostHandlers<CalendarEventIdInput, CalendarEvent, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchCalendarEventsPost: PostHandlers<SearchCalendarEventsInput, CalendarEventsSearchResult, CalendarEventsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
