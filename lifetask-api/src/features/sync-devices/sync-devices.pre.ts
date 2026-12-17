import { searchSyncDevicesSchema, type SearchSyncDevicesInput } from './sync-devices.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createSyncDeviceSchema,
  listSyncDevicesSchema,
  syncDeviceIdSchema,
  updateSyncDeviceSchema,
  type ListSyncDevicesInput,
  type SyncDeviceAttributes,
  type SyncDeviceIdInput,
  type UpdateSyncDeviceInput
} from './sync-devices.schemas.js'

export async function preListSyncDevices(context: PreContext): Promise<PreResult<ListSyncDevicesInput>> {
  const parsed = listSyncDevicesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preSyncDeviceId(context: PreContext): Promise<PreResult<SyncDeviceIdInput>> {
  const parsed = syncDeviceIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid sync device id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateSyncDevice(context: PreContext): Promise<PreResult<SyncDeviceAttributes>> {
  const parsed = createSyncDeviceSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid sync device', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateSyncDevice(context: PreContext): Promise<PreResult<UpdateSyncDeviceInput>> {
  const id = syncDeviceIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid sync device id', 400, { issues: issuesOf(id.error) })
  const changes = updateSyncDeviceSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid sync device changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchSyncDevices(context: PreContext): Promise<PreResult<SearchSyncDevicesInput>> {
  const parsed = searchSyncDevicesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
