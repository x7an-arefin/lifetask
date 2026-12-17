import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createUserVaultSchema,
  listUserVaultsSchema,
  userVaultIdSchema,
  updateUserVaultSchema,
  type ListUserVaultsInput,
  type UserVaultAttributes,
  type UserVaultIdInput,
  type UpdateUserVaultInput
} from './user-vaults.schemas.js'

export async function preListUserVaults(context: PreContext): Promise<PreResult<ListUserVaultsInput>> {
  const parsed = listUserVaultsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUserVaultId(context: PreContext): Promise<PreResult<UserVaultIdInput>> {
  const parsed = userVaultIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid user vault id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateUserVault(context: PreContext): Promise<PreResult<UserVaultAttributes>> {
  const parsed = createUserVaultSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid user vault', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateUserVault(context: PreContext): Promise<PreResult<UpdateUserVaultInput>> {
  const id = userVaultIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid user vault id', 400, { issues: issuesOf(id.error) })
  const changes = updateUserVaultSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid user vault changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}
