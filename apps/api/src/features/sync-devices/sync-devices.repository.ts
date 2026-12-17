import type { SearchSyncDevicesInput, SyncDevicesSearchResult } from './sync-devices.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { SyncDevice, SyncDeviceChanges } from './sync-devices.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, device_key, device_name, platform, app_version, last_sync_version, last_seen_at, is_revoked, created_at, updated_at'

const attributeColumns = {
  deviceKey: 'device_key',
  deviceName: 'device_name',
  platform: 'platform',
  appVersion: 'app_version',
  lastSyncVersion: 'last_sync_version',
  lastSeenAt: 'last_seen_at',
  isRevoked: 'is_revoked'
} as const

function toSyncDevice(row: Row): SyncDevice {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    deviceKey: readText(row.device_key),
    deviceName: readText(row.device_name),
    platform: readText(row.platform),
    appVersion: readNullableText(row.app_version),
    lastSyncVersion: readNumber(row.last_sync_version),
    lastSeenAt: readNumber(row.last_seen_at),
    isRevoked: readFlag(row.is_revoked),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertSyncDevice(db: SqlExecutor, syncDevice: SyncDevice): Promise<void> {
  await db.query(`INSERT INTO sync_devices (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    syncDevice.id,
    syncDevice.ownerId,
    syncDevice.deviceKey,
    syncDevice.deviceName,
    syncDevice.platform,
    syncDevice.appVersion,
    syncDevice.lastSyncVersion,
    syncDevice.lastSeenAt,
    syncDevice.isRevoked,
    syncDevice.createdAt,
    syncDevice.updatedAt
  ])
}

export async function findSyncDevice(db: SqlExecutor, id: string): Promise<SyncDevice | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM sync_devices WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toSyncDevice(row) : null
}

export async function listSyncDevices(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<SyncDevice[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM sync_devices ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM sync_devices WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toSyncDevice)
}

export async function updateSyncDevice(db: SqlExecutor, id: string, changes: SyncDeviceChanges, updatedAt: number): Promise<void> {
  const assignments: string[] = []
  const values: SqlValue[] = []
  for (const [key, column] of Object.entries(attributeColumns)) {
    const value = (changes as Record<string, SqlValue | undefined>)[key]
    if (value === undefined) continue
    assignments.push(`${column} = ?`)
    values.push(value)
  }
  assignments.push('updated_at = ?')
  values.push(updatedAt, id)
  await db.query(`UPDATE sync_devices SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteSyncDevice(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM sync_devices WHERE id = ?', [id])
}

const searchSortColumns = {
  lastSeenAt: 'last_seen_at',
  lastSyncVersion: 'last_sync_version',
  createdAt: 'created_at'
} as const

export async function searchSyncDevices(db: SqlExecutor, ownerId: string | null, input: SearchSyncDevicesInput): Promise<SyncDevicesSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(device_name) LIKE ? ESCAPE '!' OR LOWER(device_key) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern)
  }
  if (input.platform !== undefined) {
    conditions.push('platform = ?')
    params.push(input.platform)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM sync_devices${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM sync_devices${where}`, params)
  const facets: SyncDevicesSearchResult['facets'] = {}
  const platformFacet = await db.query<Row>(`SELECT platform AS value, COUNT(*) AS count FROM sync_devices${where} GROUP BY platform ORDER BY count DESC, platform ASC LIMIT 100`, params)
  facets.platform = platformFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toSyncDevice), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
