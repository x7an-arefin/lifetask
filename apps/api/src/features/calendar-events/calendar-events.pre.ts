import { searchCalendarEventsSchema, type SearchCalendarEventsInput } from './calendar-events.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createCalendarEventSchema,
  listCalendarEventsSchema,
  calendarEventIdSchema,
  updateCalendarEventSchema,
  type ListCalendarEventsInput,
  type CalendarEventAttributes,
  type CalendarEventIdInput,
  type UpdateCalendarEventInput
} from './calendar-events.schemas.js'

export async function preListCalendarEvents(context: PreContext): Promise<PreResult<ListCalendarEventsInput>> {
  const parsed = listCalendarEventsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCalendarEventId(context: PreContext): Promise<PreResult<CalendarEventIdInput>> {
  const parsed = calendarEventIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid calendar event id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateCalendarEvent(context: PreContext): Promise<PreResult<CalendarEventAttributes>> {
  const parsed = createCalendarEventSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid calendar event', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateCalendarEvent(context: PreContext): Promise<PreResult<UpdateCalendarEventInput>> {
  const id = calendarEventIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid calendar event id', 400, { issues: issuesOf(id.error) })
  const changes = updateCalendarEventSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid calendar event changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchCalendarEvents(context: PreContext): Promise<PreResult<SearchCalendarEventsInput>> {
  const parsed = searchCalendarEventsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
