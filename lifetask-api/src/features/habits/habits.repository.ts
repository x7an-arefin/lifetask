import type { SearchHabitsInput, HabitsSearchResult } from './habits.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { Habit, HabitChanges } from './habits.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, group_id, name, description, color, period, tracking_mode, target_count, polarity, days_of_week, scheduled_time, time_needed_minutes, reminder_times_json, current_streak, record_streak, is_archived, sort_order, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  groupId: 'group_id',
  name: 'name',
  description: 'description',
  color: 'color',
  period: 'period',
  trackingMode: 'tracking_mode',
  targetCount: 'target_count',
  polarity: 'polarity',
  daysOfWeek: 'days_of_week',
  scheduledTime: 'scheduled_time',
  timeNeededMinutes: 'time_needed_minutes',
  reminderTimesJson: 'reminder_times_json',
  currentStreak: 'current_streak',
  recordStreak: 'record_streak',
  isArchived: 'is_archived',
  sortOrder: 'sort_order',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toHabit(row: Row): Habit {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    groupId: readNullableText(row.group_id),
    name: readText(row.name),
    description: readNullableText(row.description),
    color: readText(row.color),
    period: readText(row.period),
    trackingMode: readText(row.tracking_mode),
    targetCount: readNumber(row.target_count),
    polarity: readText(row.polarity),
    daysOfWeek: readText(row.days_of_week),
    scheduledTime: readNullableText(row.scheduled_time),
    timeNeededMinutes: readNullableNumber(row.time_needed_minutes),
    reminderTimesJson: readNullableText(row.reminder_times_json),
    currentStreak: readNumber(row.current_streak),
    recordStreak: readNumber(row.record_streak),
    isArchived: readFlag(row.is_archived),
    sortOrder: readNumber(row.sort_order),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertHabit(db: SqlExecutor, habit: Habit): Promise<void> {
  await db.query(`INSERT INTO habits (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    habit.id,
    habit.ownerId,
    habit.groupId,
    habit.name,
    habit.description,
    habit.color,
    habit.period,
    habit.trackingMode,
    habit.targetCount,
    habit.polarity,
    habit.daysOfWeek,
    habit.scheduledTime,
    habit.timeNeededMinutes,
    habit.reminderTimesJson,
    habit.currentStreak,
    habit.recordStreak,
    habit.isArchived,
    habit.sortOrder,
    habit.isEncrypted,
    habit.encryptionNonce,
    habit.createdAt,
    habit.updatedAt
  ])
}

export async function findHabit(db: SqlExecutor, id: string): Promise<Habit | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM habits WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toHabit(row) : null
}

export async function listHabits(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<Habit[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM habits ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM habits WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toHabit)
}

export async function updateHabit(db: SqlExecutor, id: string, changes: HabitChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE habits SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteHabit(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM habits WHERE id = ?', [id])
}

const searchSortColumns = {
  sortOrder: 'sort_order',
  currentStreak: 'current_streak',
  recordStreak: 'record_streak',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchHabits(db: SqlExecutor, ownerId: string | null, input: SearchHabitsInput): Promise<HabitsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(name) LIKE ? ESCAPE '!' OR LOWER(description) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern)
  }
  if (input.groupId !== undefined) {
    conditions.push('group_id = ?')
    params.push(input.groupId)
  }
  if (input.period !== undefined) {
    conditions.push('period = ?')
    params.push(input.period)
  }
  if (input.trackingMode !== undefined) {
    conditions.push('tracking_mode = ?')
    params.push(input.trackingMode)
  }
  if (input.polarity !== undefined) {
    conditions.push('polarity = ?')
    params.push(input.polarity)
  }
  if (input.color !== undefined) {
    conditions.push('color = ?')
    params.push(input.color)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM habits${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM habits${where}`, params)
  const facets: HabitsSearchResult['facets'] = {}
  const groupIdFacet = await db.query<Row>(`SELECT group_id AS value, COUNT(*) AS count FROM habits${where} GROUP BY group_id ORDER BY count DESC, group_id ASC LIMIT 100`, params)
  facets.groupId = groupIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const periodFacet = await db.query<Row>(`SELECT period AS value, COUNT(*) AS count FROM habits${where} GROUP BY period ORDER BY count DESC, period ASC LIMIT 100`, params)
  facets.period = periodFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const trackingModeFacet = await db.query<Row>(`SELECT tracking_mode AS value, COUNT(*) AS count FROM habits${where} GROUP BY tracking_mode ORDER BY count DESC, tracking_mode ASC LIMIT 100`, params)
  facets.trackingMode = trackingModeFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const polarityFacet = await db.query<Row>(`SELECT polarity AS value, COUNT(*) AS count FROM habits${where} GROUP BY polarity ORDER BY count DESC, polarity ASC LIMIT 100`, params)
  facets.polarity = polarityFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const colorFacet = await db.query<Row>(`SELECT color AS value, COUNT(*) AS count FROM habits${where} GROUP BY color ORDER BY count DESC, color ASC LIMIT 100`, params)
  facets.color = colorFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toHabit), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
