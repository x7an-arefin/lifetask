import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createUserPreferenceSchema,
  listUserPreferencesSchema,
  userPreferenceIdSchema,
  updateUserPreferenceSchema,
  type ListUserPreferencesInput,
  type UserPreferenceAttributes,
  type UserPreferenceIdInput,
  type UpdateUserPreferenceInput
} from './user-preferences.schemas.js'

export async function preListUserPreferences(context: PreContext): Promise<PreResult<ListUserPreferencesInput>> {
  const parsed = listUserPreferencesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUserPreferenceId(context: PreContext): Promise<PreResult<UserPreferenceIdInput>> {
  const parsed = userPreferenceIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid user preference id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateUserPreference(context: PreContext): Promise<PreResult<UserPreferenceAttributes>> {
  const parsed = createUserPreferenceSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid user preference', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateUserPreference(context: PreContext): Promise<PreResult<UpdateUserPreferenceInput>> {
  const id = userPreferenceIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid user preference id', 400, { issues: issuesOf(id.error) })
  const changes = updateUserPreferenceSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid user preference changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}
