import { searchWellbeingCheckinsSchema, type SearchWellbeingCheckinsInput } from './wellbeing-checkins.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createWellbeingCheckinSchema,
  listWellbeingCheckinsSchema,
  wellbeingCheckinIdSchema,
  updateWellbeingCheckinSchema,
  type ListWellbeingCheckinsInput,
  type WellbeingCheckinAttributes,
  type WellbeingCheckinIdInput,
  type UpdateWellbeingCheckinInput
} from './wellbeing-checkins.schemas.js'

export async function preListWellbeingCheckins(context: PreContext): Promise<PreResult<ListWellbeingCheckinsInput>> {
  const parsed = listWellbeingCheckinsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preWellbeingCheckinId(context: PreContext): Promise<PreResult<WellbeingCheckinIdInput>> {
  const parsed = wellbeingCheckinIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid wellbeing checkin id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateWellbeingCheckin(context: PreContext): Promise<PreResult<WellbeingCheckinAttributes>> {
  const parsed = createWellbeingCheckinSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid wellbeing checkin', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateWellbeingCheckin(context: PreContext): Promise<PreResult<UpdateWellbeingCheckinInput>> {
  const id = wellbeingCheckinIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid wellbeing checkin id', 400, { issues: issuesOf(id.error) })
  const changes = updateWellbeingCheckinSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid wellbeing checkin changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchWellbeingCheckins(context: PreContext): Promise<PreResult<SearchWellbeingCheckinsInput>> {
  const parsed = searchWellbeingCheckinsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
