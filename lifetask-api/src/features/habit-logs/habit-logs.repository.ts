import type { SearchHabitLogsInput, HabitLogsSearchResult } from './habit-logs.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { HabitLog, HabitLogChanges } from './habit-logs.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, habit_id, log_date, week_key, count, status, note, source, logged_at, created_at, updated_at'

const attributeColumns = {
  habitId: 'habit_id',
  logDate: 'log_date',
  weekKey: 'week_key',
  count: 'count',
  status: 'status',
  note: 'note',
  source: 'source',
  loggedAt: 'logged_at'
} as const

function toHabitLog(row: Row): HabitLog {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    habitId: readText(row.habit_id),
    logDate: readText(row.log_date),
    weekKey: readText(row.week_key),
    count: readNumber(row.count),
    status: readText(row.status),
    note: readNullableText(row.note),
    source: readNullableText(row.source),
    loggedAt: readNumber(row.logged_at),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertHabitLog(db: SqlExecutor, habitLog: HabitLog): Promise<void> {
  await db.query(`INSERT INTO habit_logs (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    habitLog.id,
    habitLog.ownerId,
    habitLog.habitId,
    habitLog.logDate,
    habitLog.weekKey,
    habitLog.count,
    habitLog.status,
    habitLog.note,
    habitLog.source,
    habitLog.loggedAt,
    habitLog.createdAt,
    habitLog.updatedAt
  ])
}

export async function findHabitLog(db: SqlExecutor, id: string): Promise<HabitLog | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM habit_logs WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toHabitLog(row) : null
}

export async function listHabitLogs(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<HabitLog[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM habit_logs ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM habit_logs WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toHabitLog)
}

export async function updateHabitLog(db: SqlExecutor, id: string, changes: HabitLogChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE habit_logs SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteHabitLog(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM habit_logs WHERE id = ?', [id])
}

const searchSortColumns = {
  logDate: 'log_date',
  loggedAt: 'logged_at',
  count: 'count',
  createdAt: 'created_at'
} as const

export async function searchHabitLogs(db: SqlExecutor, ownerId: string | null, input: SearchHabitLogsInput): Promise<HabitLogsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(log_date) LIKE ? ESCAPE '!' OR LOWER(week_key) LIKE ? ESCAPE '!' OR LOWER(note) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern, pattern)
  }
  if (input.habitId !== undefined) {
    conditions.push('habit_id = ?')
    params.push(input.habitId)
  }
  if (input.logDate !== undefined) {
    conditions.push('log_date = ?')
    params.push(input.logDate)
  }
  if (input.weekKey !== undefined) {
    conditions.push('week_key = ?')
    params.push(input.weekKey)
  }
  if (input.status !== undefined) {
    conditions.push('status = ?')
    params.push(input.status)
  }
  if (input.source !== undefined) {
    conditions.push('source = ?')
    params.push(input.source)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM habit_logs${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM habit_logs${where}`, params)
  const facets: HabitLogsSearchResult['facets'] = {}
  const habitIdFacet = await db.query<Row>(`SELECT habit_id AS value, COUNT(*) AS count FROM habit_logs${where} GROUP BY habit_id ORDER BY count DESC, habit_id ASC LIMIT 100`, params)
  facets.habitId = habitIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const logDateFacet = await db.query<Row>(`SELECT log_date AS value, COUNT(*) AS count FROM habit_logs${where} GROUP BY log_date ORDER BY count DESC, log_date ASC LIMIT 100`, params)
  facets.logDate = logDateFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const weekKeyFacet = await db.query<Row>(`SELECT week_key AS value, COUNT(*) AS count FROM habit_logs${where} GROUP BY week_key ORDER BY count DESC, week_key ASC LIMIT 100`, params)
  facets.weekKey = weekKeyFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const statusFacet = await db.query<Row>(`SELECT status AS value, COUNT(*) AS count FROM habit_logs${where} GROUP BY status ORDER BY count DESC, status ASC LIMIT 100`, params)
  facets.status = statusFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const sourceFacet = await db.query<Row>(`SELECT source AS value, COUNT(*) AS count FROM habit_logs${where} GROUP BY source ORDER BY count DESC, source ASC LIMIT 100`, params)
  facets.source = sourceFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toHabitLog), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
