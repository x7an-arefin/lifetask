import type { SearchCalendarConnectionsInput, CalendarConnectionsSearchResult } from './calendar-connections.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { CalendarConnection, CalendarConnectionChanges } from './calendar-connections.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, provider, display_name, encrypted_credentials, calendar_url, color, sync_mode, read_only, is_enabled, last_synced_at, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  provider: 'provider',
  displayName: 'display_name',
  encryptedCredentials: 'encrypted_credentials',
  calendarUrl: 'calendar_url',
  color: 'color',
  syncMode: 'sync_mode',
  readOnly: 'read_only',
  isEnabled: 'is_enabled',
  lastSyncedAt: 'last_synced_at',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toCalendarConnection(row: Row): CalendarConnection {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    provider: readText(row.provider),
    displayName: readText(row.display_name),
    encryptedCredentials: readNullableText(row.encrypted_credentials),
    calendarUrl: readNullableText(row.calendar_url),
    color: readText(row.color),
    syncMode: readText(row.sync_mode),
    readOnly: readFlag(row.read_only),
    isEnabled: readFlag(row.is_enabled),
    lastSyncedAt: readNullableNumber(row.last_synced_at),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertCalendarConnection(db: SqlExecutor, calendarConnection: CalendarConnection): Promise<void> {
  await db.query(`INSERT INTO calendar_connections (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    calendarConnection.id,
    calendarConnection.ownerId,
    calendarConnection.provider,
    calendarConnection.displayName,
    calendarConnection.encryptedCredentials,
    calendarConnection.calendarUrl,
    calendarConnection.color,
    calendarConnection.syncMode,
    calendarConnection.readOnly,
    calendarConnection.isEnabled,
    calendarConnection.lastSyncedAt,
    calendarConnection.isEncrypted,
    calendarConnection.encryptionNonce,
    calendarConnection.createdAt,
    calendarConnection.updatedAt
  ])
}

export async function findCalendarConnection(db: SqlExecutor, id: string): Promise<CalendarConnection | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM calendar_connections WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toCalendarConnection(row) : null
}

export async function listCalendarConnections(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<CalendarConnection[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM calendar_connections ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM calendar_connections WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toCalendarConnection)
}

export async function updateCalendarConnection(db: SqlExecutor, id: string, changes: CalendarConnectionChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE calendar_connections SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteCalendarConnection(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM calendar_connections WHERE id = ?', [id])
}

const searchSortColumns = {
  lastSyncedAt: 'last_synced_at',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchCalendarConnections(db: SqlExecutor, ownerId: string | null, input: SearchCalendarConnectionsInput): Promise<CalendarConnectionsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(display_name) LIKE ? ESCAPE '!')")
    params.push(pattern)
  }
  if (input.provider !== undefined) {
    conditions.push('provider = ?')
    params.push(input.provider)
  }
  if (input.syncMode !== undefined) {
    conditions.push('sync_mode = ?')
    params.push(input.syncMode)
  }
  if (input.color !== undefined) {
    conditions.push('color = ?')
    params.push(input.color)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM calendar_connections${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM calendar_connections${where}`, params)
  const facets: CalendarConnectionsSearchResult['facets'] = {}
  const providerFacet = await db.query<Row>(`SELECT provider AS value, COUNT(*) AS count FROM calendar_connections${where} GROUP BY provider ORDER BY count DESC, provider ASC LIMIT 100`, params)
  facets.provider = providerFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const syncModeFacet = await db.query<Row>(`SELECT sync_mode AS value, COUNT(*) AS count FROM calendar_connections${where} GROUP BY sync_mode ORDER BY count DESC, sync_mode ASC LIMIT 100`, params)
  facets.syncMode = syncModeFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const colorFacet = await db.query<Row>(`SELECT color AS value, COUNT(*) AS count FROM calendar_connections${where} GROUP BY color ORDER BY count DESC, color ASC LIMIT 100`, params)
  facets.color = colorFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toCalendarConnection), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
