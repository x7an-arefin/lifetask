import type { SearchTasksInput, TasksSearchResult } from './tasks.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { Task, TaskChanges } from './tasks.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, area_id, goal_id, title, description, extracted_links_json, status, motivation, eisenhower_quadrant, is_important, is_urgent, planned_date, priority, aged_from_at, estimate_minutes, progress_percent, scheduled_date, surfaced_at, just_came_up, is_pinned, is_completed, completed_at, recurrence_rule, source, source_id, sort_order, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  areaId: 'area_id',
  goalId: 'goal_id',
  title: 'title',
  description: 'description',
  extractedLinksJson: 'extracted_links_json',
  status: 'status',
  motivation: 'motivation',
  eisenhowerQuadrant: 'eisenhower_quadrant',
  isImportant: 'is_important',
  isUrgent: 'is_urgent',
  plannedDate: 'planned_date',
  priority: 'priority',
  agedFromAt: 'aged_from_at',
  estimateMinutes: 'estimate_minutes',
  progressPercent: 'progress_percent',
  scheduledDate: 'scheduled_date',
  surfacedAt: 'surfaced_at',
  justCameUp: 'just_came_up',
  isPinned: 'is_pinned',
  isCompleted: 'is_completed',
  completedAt: 'completed_at',
  recurrenceRule: 'recurrence_rule',
  source: 'source',
  sourceId: 'source_id',
  sortOrder: 'sort_order',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toTask(row: Row): Task {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    areaId: readText(row.area_id),
    goalId: readNullableText(row.goal_id),
    title: readText(row.title),
    description: readNullableText(row.description),
    extractedLinksJson: readNullableText(row.extracted_links_json),
    status: readText(row.status),
    motivation: readNullableText(row.motivation),
    eisenhowerQuadrant: readNullableText(row.eisenhower_quadrant),
    isImportant: readFlag(row.is_important),
    isUrgent: readFlag(row.is_urgent),
    plannedDate: readNullableText(row.planned_date),
    priority: readNumber(row.priority),
    agedFromAt: readNumber(row.aged_from_at),
    estimateMinutes: readNullableNumber(row.estimate_minutes),
    progressPercent: readNumber(row.progress_percent),
    scheduledDate: readNullableText(row.scheduled_date),
    surfacedAt: readNullableNumber(row.surfaced_at),
    justCameUp: readFlag(row.just_came_up),
    isPinned: readFlag(row.is_pinned),
    isCompleted: readFlag(row.is_completed),
    completedAt: readNullableNumber(row.completed_at),
    recurrenceRule: readNullableText(row.recurrence_rule),
    source: readNullableText(row.source),
    sourceId: readNullableText(row.source_id),
    sortOrder: readNumber(row.sort_order),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertTask(db: SqlExecutor, task: Task): Promise<void> {
  await db.query(`INSERT INTO tasks (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    task.id,
    task.ownerId,
    task.areaId,
    task.goalId,
    task.title,
    task.description,
    task.extractedLinksJson,
    task.status,
    task.motivation,
    task.eisenhowerQuadrant,
    task.isImportant,
    task.isUrgent,
    task.plannedDate,
    task.priority,
    task.agedFromAt,
    task.estimateMinutes,
    task.progressPercent,
    task.scheduledDate,
    task.surfacedAt,
    task.justCameUp,
    task.isPinned,
    task.isCompleted,
    task.completedAt,
    task.recurrenceRule,
    task.source,
    task.sourceId,
    task.sortOrder,
    task.isEncrypted,
    task.encryptionNonce,
    task.createdAt,
    task.updatedAt
  ])
}

export async function findTask(db: SqlExecutor, id: string): Promise<Task | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM tasks WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toTask(row) : null
}

export async function listTasks(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<Task[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM tasks ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM tasks WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toTask)
}

export async function updateTask(db: SqlExecutor, id: string, changes: TaskChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE tasks SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteTask(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM tasks WHERE id = ?', [id])
}

const searchSortColumns = {
  priority: 'priority',
  agedFromAt: 'aged_from_at',
  estimateMinutes: 'estimate_minutes',
  progressPercent: 'progress_percent',
  completedAt: 'completed_at',
  plannedDate: 'planned_date',
  scheduledDate: 'scheduled_date',
  sortOrder: 'sort_order',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchTasks(db: SqlExecutor, ownerId: string | null, input: SearchTasksInput): Promise<TasksSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(title) LIKE ? ESCAPE '!' OR LOWER(description) LIKE ? ESCAPE '!' OR LOWER(source_id) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern, pattern)
  }
  if (input.areaId !== undefined) {
    conditions.push('area_id = ?')
    params.push(input.areaId)
  }
  if (input.goalId !== undefined) {
    conditions.push('goal_id = ?')
    params.push(input.goalId)
  }
  if (input.status !== undefined) {
    conditions.push('status = ?')
    params.push(input.status)
  }
  if (input.motivation !== undefined) {
    conditions.push('motivation = ?')
    params.push(input.motivation)
  }
  if (input.eisenhowerQuadrant !== undefined) {
    conditions.push('eisenhower_quadrant = ?')
    params.push(input.eisenhowerQuadrant)
  }
  if (input.plannedDate !== undefined) {
    conditions.push('planned_date = ?')
    params.push(input.plannedDate)
  }
  if (input.scheduledDate !== undefined) {
    conditions.push('scheduled_date = ?')
    params.push(input.scheduledDate)
  }
  if (input.source !== undefined) {
    conditions.push('source = ?')
    params.push(input.source)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM tasks${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM tasks${where}`, params)
  const facets: TasksSearchResult['facets'] = {}
  const areaIdFacet = await db.query<Row>(`SELECT area_id AS value, COUNT(*) AS count FROM tasks${where} GROUP BY area_id ORDER BY count DESC, area_id ASC LIMIT 100`, params)
  facets.areaId = areaIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const goalIdFacet = await db.query<Row>(`SELECT goal_id AS value, COUNT(*) AS count FROM tasks${where} GROUP BY goal_id ORDER BY count DESC, goal_id ASC LIMIT 100`, params)
  facets.goalId = goalIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const statusFacet = await db.query<Row>(`SELECT status AS value, COUNT(*) AS count FROM tasks${where} GROUP BY status ORDER BY count DESC, status ASC LIMIT 100`, params)
  facets.status = statusFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const motivationFacet = await db.query<Row>(`SELECT motivation AS value, COUNT(*) AS count FROM tasks${where} GROUP BY motivation ORDER BY count DESC, motivation ASC LIMIT 100`, params)
  facets.motivation = motivationFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const eisenhowerQuadrantFacet = await db.query<Row>(`SELECT eisenhower_quadrant AS value, COUNT(*) AS count FROM tasks${where} GROUP BY eisenhower_quadrant ORDER BY count DESC, eisenhower_quadrant ASC LIMIT 100`, params)
  facets.eisenhowerQuadrant = eisenhowerQuadrantFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const plannedDateFacet = await db.query<Row>(`SELECT planned_date AS value, COUNT(*) AS count FROM tasks${where} GROUP BY planned_date ORDER BY count DESC, planned_date ASC LIMIT 100`, params)
  facets.plannedDate = plannedDateFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const scheduledDateFacet = await db.query<Row>(`SELECT scheduled_date AS value, COUNT(*) AS count FROM tasks${where} GROUP BY scheduled_date ORDER BY count DESC, scheduled_date ASC LIMIT 100`, params)
  facets.scheduledDate = scheduledDateFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const sourceFacet = await db.query<Row>(`SELECT source AS value, COUNT(*) AS count FROM tasks${where} GROUP BY source ORDER BY count DESC, source ASC LIMIT 100`, params)
  facets.source = sourceFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toTask), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
