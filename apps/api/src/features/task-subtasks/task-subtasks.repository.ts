import type { SearchTaskSubtasksInput, TaskSubtasksSearchResult } from './task-subtasks.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { TaskSubtask, TaskSubtaskChanges } from './task-subtasks.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, task_id, parent_subtask_id, title, is_completed, completed_at, sort_order, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  taskId: 'task_id',
  parentSubtaskId: 'parent_subtask_id',
  title: 'title',
  isCompleted: 'is_completed',
  completedAt: 'completed_at',
  sortOrder: 'sort_order',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toTaskSubtask(row: Row): TaskSubtask {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    taskId: readText(row.task_id),
    parentSubtaskId: readNullableText(row.parent_subtask_id),
    title: readText(row.title),
    isCompleted: readFlag(row.is_completed),
    completedAt: readNullableNumber(row.completed_at),
    sortOrder: readNumber(row.sort_order),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertTaskSubtask(db: SqlExecutor, taskSubtask: TaskSubtask): Promise<void> {
  await db.query(`INSERT INTO task_subtasks (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    taskSubtask.id,
    taskSubtask.ownerId,
    taskSubtask.taskId,
    taskSubtask.parentSubtaskId,
    taskSubtask.title,
    taskSubtask.isCompleted,
    taskSubtask.completedAt,
    taskSubtask.sortOrder,
    taskSubtask.isEncrypted,
    taskSubtask.encryptionNonce,
    taskSubtask.createdAt,
    taskSubtask.updatedAt
  ])
}

export async function findTaskSubtask(db: SqlExecutor, id: string): Promise<TaskSubtask | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM task_subtasks WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toTaskSubtask(row) : null
}

export async function listTaskSubtasks(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<TaskSubtask[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM task_subtasks ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM task_subtasks WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toTaskSubtask)
}

export async function updateTaskSubtask(db: SqlExecutor, id: string, changes: TaskSubtaskChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE task_subtasks SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteTaskSubtask(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM task_subtasks WHERE id = ?', [id])
}

const searchSortColumns = {
  sortOrder: 'sort_order',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchTaskSubtasks(db: SqlExecutor, ownerId: string | null, input: SearchTaskSubtasksInput): Promise<TaskSubtasksSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(title) LIKE ? ESCAPE '!')")
    params.push(pattern)
  }
  if (input.taskId !== undefined) {
    conditions.push('task_id = ?')
    params.push(input.taskId)
  }
  if (input.parentSubtaskId !== undefined) {
    conditions.push('parent_subtask_id = ?')
    params.push(input.parentSubtaskId)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM task_subtasks${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM task_subtasks${where}`, params)
  const facets: TaskSubtasksSearchResult['facets'] = {}
  const taskIdFacet = await db.query<Row>(`SELECT task_id AS value, COUNT(*) AS count FROM task_subtasks${where} GROUP BY task_id ORDER BY count DESC, task_id ASC LIMIT 100`, params)
  facets.taskId = taskIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const parentSubtaskIdFacet = await db.query<Row>(`SELECT parent_subtask_id AS value, COUNT(*) AS count FROM task_subtasks${where} GROUP BY parent_subtask_id ORDER BY count DESC, parent_subtask_id ASC LIMIT 100`, params)
  facets.parentSubtaskId = parentSubtaskIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toTaskSubtask), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
