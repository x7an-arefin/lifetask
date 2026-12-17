import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  habitIdParamSchema,
  matrixQuerySchema,
  trackHabitBodySchema,
  upsertWellbeingSchema,
  wellbeingSummaryQuerySchema,
  type MatrixQuery,
  type TrackHabitInput,
  type UpsertWellbeingInput,
  type WellbeingSummaryQuery
} from './habit-analytics.schemas.js'

export async function preTrackHabit(context: PreContext): Promise<PreResult<TrackHabitInput>> {
  const id = habitIdParamSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Habit identifier must be a valid UUID', 400)
  const parsed = trackHabitBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid habit tracking payload', 400, { issues: issuesOf(parsed.error) })
  return preOk({ id: id.data.id, ...parsed.data })
}

export async function preHabitMatrix(context: PreContext): Promise<PreResult<MatrixQuery>> {
  const parsed = matrixQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid habit matrix query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpsertWellbeing(context: PreContext): Promise<PreResult<UpsertWellbeingInput>> {
  const parsed = upsertWellbeingSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid well-being check-in payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preWellbeingSummary(context: PreContext): Promise<PreResult<WellbeingSummaryQuery>> {
  const parsed = wellbeingSummaryQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid well-being summary query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
