import { searchHabitGroupsSchema, type SearchHabitGroupsInput } from './habit-groups.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createHabitGroupSchema,
  listHabitGroupsSchema,
  habitGroupIdSchema,
  updateHabitGroupSchema,
  type ListHabitGroupsInput,
  type HabitGroupAttributes,
  type HabitGroupIdInput,
  type UpdateHabitGroupInput
} from './habit-groups.schemas.js'

export async function preListHabitGroups(context: PreContext): Promise<PreResult<ListHabitGroupsInput>> {
  const parsed = listHabitGroupsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preHabitGroupId(context: PreContext): Promise<PreResult<HabitGroupIdInput>> {
  const parsed = habitGroupIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid habit group id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateHabitGroup(context: PreContext): Promise<PreResult<HabitGroupAttributes>> {
  const parsed = createHabitGroupSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid habit group', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateHabitGroup(context: PreContext): Promise<PreResult<UpdateHabitGroupInput>> {
  const id = habitGroupIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid habit group id', 400, { issues: issuesOf(id.error) })
  const changes = updateHabitGroupSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid habit group changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchHabitGroups(context: PreContext): Promise<PreResult<SearchHabitGroupsInput>> {
  const parsed = searchHabitGroupsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
