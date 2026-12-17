import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  dayQuerySchema,
  eventIdParamSchema,
  promoteQuickNoteSchema,
  spawnMeetingNoteSchema,
  type DayQuery,
  type PromoteQuickNoteInput,
  type SpawnMeetingNoteInput
} from './daily-planner.schemas.js'

export async function preDayPlan(context: PreContext): Promise<PreResult<DayQuery>> {
  const parsed = dayQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid day query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function prePromoteQuickNote(context: PreContext): Promise<PreResult<PromoteQuickNoteInput>> {
  const parsed = promoteQuickNoteSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid quick note promotion payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preSpawnMeetingNote(context: PreContext): Promise<PreResult<SpawnMeetingNoteInput>> {
  const id = eventIdParamSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Calendar event identifier must be a valid UUID', 400)
  const parsed = spawnMeetingNoteSchema.safeParse(context.raw.body ?? {})
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid meeting note payload', 400, { issues: issuesOf(parsed.error) })
  return preOk({ id: id.data.id, ...parsed.data })
}
