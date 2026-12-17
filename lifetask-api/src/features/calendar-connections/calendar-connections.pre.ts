import { searchCalendarConnectionsSchema, type SearchCalendarConnectionsInput } from './calendar-connections.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createCalendarConnectionSchema,
  listCalendarConnectionsSchema,
  calendarConnectionIdSchema,
  updateCalendarConnectionSchema,
  type ListCalendarConnectionsInput,
  type CalendarConnectionAttributes,
  type CalendarConnectionIdInput,
  type UpdateCalendarConnectionInput
} from './calendar-connections.schemas.js'

export async function preListCalendarConnections(context: PreContext): Promise<PreResult<ListCalendarConnectionsInput>> {
  const parsed = listCalendarConnectionsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCalendarConnectionId(context: PreContext): Promise<PreResult<CalendarConnectionIdInput>> {
  const parsed = calendarConnectionIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid calendar connection id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateCalendarConnection(context: PreContext): Promise<PreResult<CalendarConnectionAttributes>> {
  const parsed = createCalendarConnectionSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid calendar connection', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateCalendarConnection(context: PreContext): Promise<PreResult<UpdateCalendarConnectionInput>> {
  const id = calendarConnectionIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid calendar connection id', 400, { issues: issuesOf(id.error) })
  const changes = updateCalendarConnectionSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid calendar connection changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchCalendarConnections(context: PreContext): Promise<PreResult<SearchCalendarConnectionsInput>> {
  const parsed = searchCalendarConnectionsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
