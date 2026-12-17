import { searchHabitsSchema, type SearchHabitsInput } from './habits.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createHabitSchema,
  listHabitsSchema,
  habitIdSchema,
  updateHabitSchema,
  type ListHabitsInput,
  type HabitAttributes,
  type HabitIdInput,
  type UpdateHabitInput
} from './habits.schemas.js'

export async function preListHabits(context: PreContext): Promise<PreResult<ListHabitsInput>> {
  const parsed = listHabitsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preHabitId(context: PreContext): Promise<PreResult<HabitIdInput>> {
  const parsed = habitIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid habit id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateHabit(context: PreContext): Promise<PreResult<HabitAttributes>> {
  const parsed = createHabitSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid habit', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateHabit(context: PreContext): Promise<PreResult<UpdateHabitInput>> {
  const id = habitIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid habit id', 400, { issues: issuesOf(id.error) })
  const changes = updateHabitSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid habit changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchHabits(context: PreContext): Promise<PreResult<SearchHabitsInput>> {
  const parsed = searchHabitsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
