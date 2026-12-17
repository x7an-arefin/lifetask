import { searchFocusSessionsSchema, type SearchFocusSessionsInput } from './focus-sessions.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createFocusSessionSchema,
  listFocusSessionsSchema,
  focusSessionIdSchema,
  updateFocusSessionSchema,
  type ListFocusSessionsInput,
  type FocusSessionAttributes,
  type FocusSessionIdInput,
  type UpdateFocusSessionInput
} from './focus-sessions.schemas.js'

export async function preListFocusSessions(context: PreContext): Promise<PreResult<ListFocusSessionsInput>> {
  const parsed = listFocusSessionsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preFocusSessionId(context: PreContext): Promise<PreResult<FocusSessionIdInput>> {
  const parsed = focusSessionIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid focus session id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateFocusSession(context: PreContext): Promise<PreResult<FocusSessionAttributes>> {
  const parsed = createFocusSessionSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid focus session', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateFocusSession(context: PreContext): Promise<PreResult<UpdateFocusSessionInput>> {
  const id = focusSessionIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid focus session id', 400, { issues: issuesOf(id.error) })
  const changes = updateFocusSessionSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid focus session changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchFocusSessions(context: PreContext): Promise<PreResult<SearchFocusSessionsInput>> {
  const parsed = searchFocusSessionsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
