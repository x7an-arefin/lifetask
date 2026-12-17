import type { SearchHabitGroupsInput, HabitGroupsSearchResult } from './habit-groups.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { HabitGroup, HabitGroupChanges } from './habit-groups.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, name, color, is_collapsed, sort_order, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  name: 'name',
  color: 'color',
  isCollapsed: 'is_collapsed',
  sortOrder: 'sort_order',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toHabitGroup(row: Row): HabitGroup {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    name: readText(row.name),
    color: readNullableText(row.color),
    isCollapsed: readFlag(row.is_collapsed),
    sortOrder: readNumber(row.sort_order),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertHabitGroup(db: SqlExecutor, habitGroup: HabitGroup): Promise<void> {
  await db.query(`INSERT INTO habit_groups (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    habitGroup.id,
    habitGroup.ownerId,
    habitGroup.name,
    habitGroup.color,
    habitGroup.isCollapsed,
    habitGroup.sortOrder,
    habitGroup.isEncrypted,
    habitGroup.encryptionNonce,
    habitGroup.createdAt,
    habitGroup.updatedAt
  ])
}

export async function findHabitGroup(db: SqlExecutor, id: string): Promise<HabitGroup | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM habit_groups WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toHabitGroup(row) : null
}

export async function listHabitGroups(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<HabitGroup[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM habit_groups ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM habit_groups WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toHabitGroup)
}

export async function updateHabitGroup(db: SqlExecutor, id: string, changes: HabitGroupChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE habit_groups SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteHabitGroup(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM habit_groups WHERE id = ?', [id])
}

const searchSortColumns = {
  sortOrder: 'sort_order',
  name: 'name',
  createdAt: 'created_at'
} as const

export async function searchHabitGroups(db: SqlExecutor, ownerId: string | null, input: SearchHabitGroupsInput): Promise<HabitGroupsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(name) LIKE ? ESCAPE '!')")
    params.push(pattern)
  }
  if (input.color !== undefined) {
    conditions.push('color = ?')
    params.push(input.color)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM habit_groups${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM habit_groups${where}`, params)
  const facets: HabitGroupsSearchResult['facets'] = {}
  const colorFacet = await db.query<Row>(`SELECT color AS value, COUNT(*) AS count FROM habit_groups${where} GROUP BY color ORDER BY count DESC, color ASC LIMIT 100`, params)
  facets.color = colorFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toHabitGroup), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
