import { searchGoalsSchema, type SearchGoalsInput } from './goals.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createGoalSchema,
  listGoalsSchema,
  goalIdSchema,
  updateGoalSchema,
  type ListGoalsInput,
  type GoalAttributes,
  type GoalIdInput,
  type UpdateGoalInput
} from './goals.schemas.js'

export async function preListGoals(context: PreContext): Promise<PreResult<ListGoalsInput>> {
  const parsed = listGoalsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preGoalId(context: PreContext): Promise<PreResult<GoalIdInput>> {
  const parsed = goalIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid goal id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateGoal(context: PreContext): Promise<PreResult<GoalAttributes>> {
  const parsed = createGoalSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid goal', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateGoal(context: PreContext): Promise<PreResult<UpdateGoalInput>> {
  const id = goalIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid goal id', 400, { issues: issuesOf(id.error) })
  const changes = updateGoalSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid goal changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchGoals(context: PreContext): Promise<PreResult<SearchGoalsInput>> {
  const parsed = searchGoalsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
