import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  emptyInputSchema,
  globalSearchQuerySchema,
  overviewQuerySchema,
  syncPullQuerySchema,
  syncPushBodySchema,
  vaultResetBodySchema,
  type EmptyInput,
  type GlobalSearchQuery,
  type OverviewQuery,
  type SyncPullQuery,
  type SyncPushInput,
  type VaultResetInput
} from './workspace-sync.schemas.js'

export async function preOverview(context: PreContext): Promise<PreResult<OverviewQuery>> {
  const parsed = overviewQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid overview query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preGlobalSearch(context: PreContext): Promise<PreResult<GlobalSearchQuery>> {
  const parsed = globalSearchQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preSyncPush(context: PreContext): Promise<PreResult<SyncPushInput>> {
  const parsed = syncPushBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid sync push payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preSyncPull(context: PreContext): Promise<PreResult<SyncPullQuery>> {
  const parsed = syncPullQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid sync pull query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preEmpty(context: PreContext): Promise<PreResult<EmptyInput>> {
  const parsed = emptyInputSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Unexpected query parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preVaultReset(context: PreContext): Promise<PreResult<VaultResetInput>> {
  const parsed = vaultResetBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Provide confirm equal to WIPE_ENCRYPTED_VAULT', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
