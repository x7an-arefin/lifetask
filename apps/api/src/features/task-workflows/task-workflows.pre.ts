import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  completeTaskBodySchema,
  deferTaskBodySchema,
  deleteGoalBodySchema,
  logbookQuerySchema,
  nextOverviewQuerySchema,
  prioritizedQuerySchema,
  startFocusBodySchema,
  surfaceDueBodySchema,
  switchWorkflowBodySchema,
  uuidParamSchema,
  type CompleteTaskInput,
  type DeferTaskInput,
  type DeleteGoalInput,
  type LogbookQuery,
  type NextOverviewQuery,
  type PrioritizedQuery,
  type StartFocusInput,
  type SurfaceDueInput,
  type SwitchWorkflowInput,
  type UuidParam
} from './task-workflows.schemas.js'

function parseId(context: PreContext): UuidParam | null {
  const parsed = uuidParamSchema.safeParse(context.raw.params)
  return parsed.success ? parsed.data : null
}

export async function prePrioritized(context: PreContext): Promise<PreResult<PrioritizedQuery>> {
  const parsed = prioritizedQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid prioritized query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preNextOverview(context: PreContext): Promise<PreResult<NextOverviewQuery>> {
  const parsed = nextOverviewQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid next overview query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preLogbook(context: PreContext): Promise<PreResult<LogbookQuery>> {
  const parsed = logbookQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid logbook query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUuidParam(context: PreContext): Promise<PreResult<UuidParam>> {
  const id = parseId(context)
  if (id === null) return preFail('VALIDATION_FAILED', 'Identifier must be a valid UUID', 400)
  return preOk(id)
}

export async function preCompleteTask(context: PreContext): Promise<PreResult<CompleteTaskInput>> {
  const id = parseId(context)
  if (id === null) return preFail('VALIDATION_FAILED', 'Task identifier must be a valid UUID', 400)
  const parsed = completeTaskBodySchema.safeParse(context.raw.body ?? {})
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid completion payload', 400, { issues: issuesOf(parsed.error) })
  return preOk({ id: id.id, completed: parsed.data.completed })
}

export async function preDeferTask(context: PreContext): Promise<PreResult<DeferTaskInput>> {
  const id = parseId(context)
  if (id === null) return preFail('VALIDATION_FAILED', 'Task identifier must be a valid UUID', 400)
  const parsed = deferTaskBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid defer payload', 400, { issues: issuesOf(parsed.error) })
  return preOk({ id: id.id, scheduledDate: parsed.data.scheduledDate })
}

export async function preSurfaceDue(context: PreContext): Promise<PreResult<SurfaceDueInput>> {
  const parsed = surfaceDueBodySchema.safeParse(context.raw.body ?? {})
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid surface-due payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preSwitchWorkflow(context: PreContext): Promise<PreResult<SwitchWorkflowInput>> {
  const id = parseId(context)
  if (id === null) return preFail('VALIDATION_FAILED', 'Area identifier must be a valid UUID', 400)
  const parsed = switchWorkflowBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid workflow switch payload', 400, { issues: issuesOf(parsed.error) })
  return preOk({ id: id.id, ...parsed.data })
}

export async function preDeleteGoal(context: PreContext): Promise<PreResult<DeleteGoalInput>> {
  const id = parseId(context)
  if (id === null) return preFail('VALIDATION_FAILED', 'Goal identifier must be a valid UUID', 400)
  const parsed = deleteGoalBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid goal deletion payload', 400, { issues: issuesOf(parsed.error) })
  return preOk({ id: id.id, taskAction: parsed.data.taskAction })
}

export async function preStartFocus(context: PreContext): Promise<PreResult<StartFocusInput>> {
  const parsed = startFocusBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid focus session payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
