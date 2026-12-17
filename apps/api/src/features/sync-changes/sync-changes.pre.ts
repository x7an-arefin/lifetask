import { searchSyncChangesSchema, type SearchSyncChangesInput } from './sync-changes.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createSyncChangeSchema,
  listSyncChangesSchema,
  syncChangeIdSchema,
  updateSyncChangeSchema,
  type ListSyncChangesInput,
  type SyncChangeAttributes,
  type SyncChangeIdInput,
  type UpdateSyncChangeInput
} from './sync-changes.schemas.js'

export async function preListSyncChanges(context: PreContext): Promise<PreResult<ListSyncChangesInput>> {
  const parsed = listSyncChangesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preSyncChangeId(context: PreContext): Promise<PreResult<SyncChangeIdInput>> {
  const parsed = syncChangeIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid sync change id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateSyncChange(context: PreContext): Promise<PreResult<SyncChangeAttributes>> {
  const parsed = createSyncChangeSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid sync change', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateSyncChange(context: PreContext): Promise<PreResult<UpdateSyncChangeInput>> {
  const id = syncChangeIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid sync change id', 400, { issues: issuesOf(id.error) })
  const changes = updateSyncChangeSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid sync change changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchSyncChanges(context: PreContext): Promise<PreResult<SearchSyncChangesInput>> {
  const parsed = searchSyncChangesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
