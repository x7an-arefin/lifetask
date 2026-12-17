import type { SearchFocusSessionsInput, FocusSessionsSearchResult } from './focus-sessions.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { FocusSession, FocusSessionChanges } from './focus-sessions.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, task_id, area_id, duration_minutes, status, started_at, ends_at, paused_remaining_ms, ended_at, device_label, bell_enabled, created_at, updated_at'

const attributeColumns = {
  taskId: 'task_id',
  areaId: 'area_id',
  durationMinutes: 'duration_minutes',
  status: 'status',
  startedAt: 'started_at',
  endsAt: 'ends_at',
  pausedRemainingMs: 'paused_remaining_ms',
  endedAt: 'ended_at',
  deviceLabel: 'device_label',
  bellEnabled: 'bell_enabled'
} as const

function toFocusSession(row: Row): FocusSession {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    taskId: readText(row.task_id),
    areaId: readText(row.area_id),
    durationMinutes: readNumber(row.duration_minutes),
    status: readText(row.status),
    startedAt: readNumber(row.started_at),
    endsAt: readNumber(row.ends_at),
    pausedRemainingMs: readNullableNumber(row.paused_remaining_ms),
    endedAt: readNullableNumber(row.ended_at),
    deviceLabel: readNullableText(row.device_label),
    bellEnabled: readFlag(row.bell_enabled),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertFocusSession(db: SqlExecutor, focusSession: FocusSession): Promise<void> {
  await db.query(`INSERT INTO focus_sessions (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    focusSession.id,
    focusSession.ownerId,
    focusSession.taskId,
    focusSession.areaId,
    focusSession.durationMinutes,
    focusSession.status,
    focusSession.startedAt,
    focusSession.endsAt,
    focusSession.pausedRemainingMs,
    focusSession.endedAt,
    focusSession.deviceLabel,
    focusSession.bellEnabled,
    focusSession.createdAt,
    focusSession.updatedAt
  ])
}

export async function findFocusSession(db: SqlExecutor, id: string): Promise<FocusSession | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM focus_sessions WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toFocusSession(row) : null
}

export async function listFocusSessions(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<FocusSession[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM focus_sessions ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM focus_sessions WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toFocusSession)
}

export async function updateFocusSession(db: SqlExecutor, id: string, changes: FocusSessionChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE focus_sessions SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteFocusSession(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM focus_sessions WHERE id = ?', [id])
}

const searchSortColumns = {
  startedAt: 'started_at',
  endsAt: 'ends_at',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchFocusSessions(db: SqlExecutor, ownerId: string | null, input: SearchFocusSessionsInput): Promise<FocusSessionsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(device_label) LIKE ? ESCAPE '!')")
    params.push(pattern)
  }
  if (input.taskId !== undefined) {
    conditions.push('task_id = ?')
    params.push(input.taskId)
  }
  if (input.areaId !== undefined) {
    conditions.push('area_id = ?')
    params.push(input.areaId)
  }
  if (input.status !== undefined) {
    conditions.push('status = ?')
    params.push(input.status)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM focus_sessions${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM focus_sessions${where}`, params)
  const facets: FocusSessionsSearchResult['facets'] = {}
  const taskIdFacet = await db.query<Row>(`SELECT task_id AS value, COUNT(*) AS count FROM focus_sessions${where} GROUP BY task_id ORDER BY count DESC, task_id ASC LIMIT 100`, params)
  facets.taskId = taskIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const areaIdFacet = await db.query<Row>(`SELECT area_id AS value, COUNT(*) AS count FROM focus_sessions${where} GROUP BY area_id ORDER BY count DESC, area_id ASC LIMIT 100`, params)
  facets.areaId = areaIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const statusFacet = await db.query<Row>(`SELECT status AS value, COUNT(*) AS count FROM focus_sessions${where} GROUP BY status ORDER BY count DESC, status ASC LIMIT 100`, params)
  facets.status = statusFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toFocusSession), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
