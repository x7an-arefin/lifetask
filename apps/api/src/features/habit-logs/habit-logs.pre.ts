import { searchHabitLogsSchema, type SearchHabitLogsInput } from './habit-logs.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createHabitLogSchema,
  listHabitLogsSchema,
  habitLogIdSchema,
  updateHabitLogSchema,
  type ListHabitLogsInput,
  type HabitLogAttributes,
  type HabitLogIdInput,
  type UpdateHabitLogInput
} from './habit-logs.schemas.js'

export async function preListHabitLogs(context: PreContext): Promise<PreResult<ListHabitLogsInput>> {
  const parsed = listHabitLogsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preHabitLogId(context: PreContext): Promise<PreResult<HabitLogIdInput>> {
  const parsed = habitLogIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid habit log id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateHabitLog(context: PreContext): Promise<PreResult<HabitLogAttributes>> {
  const parsed = createHabitLogSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid habit log', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateHabitLog(context: PreContext): Promise<PreResult<UpdateHabitLogInput>> {
  const id = habitLogIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid habit log id', 400, { issues: issuesOf(id.error) })
  const changes = updateHabitLogSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid habit log changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchHabitLogs(context: PreContext): Promise<PreResult<SearchHabitLogsInput>> {
  const parsed = searchHabitLogsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
