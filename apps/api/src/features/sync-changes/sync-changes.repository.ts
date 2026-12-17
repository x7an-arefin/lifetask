import type { SearchSyncChangesInput, SyncChangesSearchResult } from './sync-changes.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNumber, readText } from '../../shared/rows.js'
import type { SyncChange, SyncChangeChanges } from './sync-changes.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, device_id, entity_type, entity_id, operation, version, encrypted_delta, encryption_nonce, is_tombstone, created_at, updated_at'

const attributeColumns = {
  deviceId: 'device_id',
  entityType: 'entity_type',
  entityId: 'entity_id',
  operation: 'operation',
  version: 'version',
  encryptedDelta: 'encrypted_delta',
  encryptionNonce: 'encryption_nonce',
  isTombstone: 'is_tombstone'
} as const

function toSyncChange(row: Row): SyncChange {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    deviceId: readText(row.device_id),
    entityType: readText(row.entity_type),
    entityId: readText(row.entity_id),
    operation: readText(row.operation),
    version: readNumber(row.version),
    encryptedDelta: readText(row.encrypted_delta),
    encryptionNonce: readText(row.encryption_nonce),
    isTombstone: readFlag(row.is_tombstone),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertSyncChange(db: SqlExecutor, syncChange: SyncChange): Promise<void> {
  await db.query(`INSERT INTO sync_changes (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    syncChange.id,
    syncChange.ownerId,
    syncChange.deviceId,
    syncChange.entityType,
    syncChange.entityId,
    syncChange.operation,
    syncChange.version,
    syncChange.encryptedDelta,
    syncChange.encryptionNonce,
    syncChange.isTombstone,
    syncChange.createdAt,
    syncChange.updatedAt
  ])
}

export async function findSyncChange(db: SqlExecutor, id: string): Promise<SyncChange | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM sync_changes WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toSyncChange(row) : null
}

export async function listSyncChanges(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<SyncChange[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM sync_changes ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM sync_changes WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toSyncChange)
}

export async function updateSyncChange(db: SqlExecutor, id: string, changes: SyncChangeChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE sync_changes SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteSyncChange(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM sync_changes WHERE id = ?', [id])
}

const searchSortColumns = {
  version: 'version',
  createdAt: 'created_at'
} as const

export async function searchSyncChanges(db: SqlExecutor, ownerId: string | null, input: SearchSyncChangesInput): Promise<SyncChangesSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(entity_id) LIKE ? ESCAPE '!' OR LOWER(device_id) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern)
  }
  if (input.deviceId !== undefined) {
    conditions.push('device_id = ?')
    params.push(input.deviceId)
  }
  if (input.entityType !== undefined) {
    conditions.push('entity_type = ?')
    params.push(input.entityType)
  }
  if (input.operation !== undefined) {
    conditions.push('operation = ?')
    params.push(input.operation)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM sync_changes${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM sync_changes${where}`, params)
  const facets: SyncChangesSearchResult['facets'] = {}
  const deviceIdFacet = await db.query<Row>(`SELECT device_id AS value, COUNT(*) AS count FROM sync_changes${where} GROUP BY device_id ORDER BY count DESC, device_id ASC LIMIT 100`, params)
  facets.deviceId = deviceIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const entityTypeFacet = await db.query<Row>(`SELECT entity_type AS value, COUNT(*) AS count FROM sync_changes${where} GROUP BY entity_type ORDER BY count DESC, entity_type ASC LIMIT 100`, params)
  facets.entityType = entityTypeFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const operationFacet = await db.query<Row>(`SELECT operation AS value, COUNT(*) AS count FROM sync_changes${where} GROUP BY operation ORDER BY count DESC, operation ASC LIMIT 100`, params)
  facets.operation = operationFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toSyncChange), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
