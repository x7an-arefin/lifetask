import type { SearchGoalsInput, GoalsSearchResult } from './goals.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { Goal, GoalChanges } from './goals.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, area_id, title, description, icon, color, due_date, status, completed_at, sort_order, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  areaId: 'area_id',
  title: 'title',
  description: 'description',
  icon: 'icon',
  color: 'color',
  dueDate: 'due_date',
  status: 'status',
  completedAt: 'completed_at',
  sortOrder: 'sort_order',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toGoal(row: Row): Goal {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    areaId: readText(row.area_id),
    title: readText(row.title),
    description: readNullableText(row.description),
    icon: readNullableText(row.icon),
    color: readNullableText(row.color),
    dueDate: readNullableText(row.due_date),
    status: readText(row.status),
    completedAt: readNullableNumber(row.completed_at),
    sortOrder: readNumber(row.sort_order),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertGoal(db: SqlExecutor, goal: Goal): Promise<void> {
  await db.query(`INSERT INTO goals (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    goal.id,
    goal.ownerId,
    goal.areaId,
    goal.title,
    goal.description,
    goal.icon,
    goal.color,
    goal.dueDate,
    goal.status,
    goal.completedAt,
    goal.sortOrder,
    goal.isEncrypted,
    goal.encryptionNonce,
    goal.createdAt,
    goal.updatedAt
  ])
}

export async function findGoal(db: SqlExecutor, id: string): Promise<Goal | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM goals WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toGoal(row) : null
}

export async function listGoals(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<Goal[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM goals ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM goals WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toGoal)
}

export async function updateGoal(db: SqlExecutor, id: string, changes: GoalChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE goals SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteGoal(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM goals WHERE id = ?', [id])
}

const searchSortColumns = {
  sortOrder: 'sort_order',
  dueDate: 'due_date',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchGoals(db: SqlExecutor, ownerId: string | null, input: SearchGoalsInput): Promise<GoalsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(title) LIKE ? ESCAPE '!' OR LOWER(description) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern)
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
  const result = await db.query<Row>(`SELECT ${columns} FROM goals${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM goals${where}`, params)
  const facets: GoalsSearchResult['facets'] = {}
  const areaIdFacet = await db.query<Row>(`SELECT area_id AS value, COUNT(*) AS count FROM goals${where} GROUP BY area_id ORDER BY count DESC, area_id ASC LIMIT 100`, params)
  facets.areaId = areaIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const statusFacet = await db.query<Row>(`SELECT status AS value, COUNT(*) AS count FROM goals${where} GROUP BY status ORDER BY count DESC, status ASC LIMIT 100`, params)
  facets.status = statusFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toGoal), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
