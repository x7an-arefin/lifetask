import type { SearchAreasInput, AreasSearchResult } from './areas.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { Area, AreaChanges } from './areas.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, name, description, icon, color, workflow, default_section, wip_limit, show_badge_count, is_inbox, is_archived, sort_order, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  name: 'name',
  description: 'description',
  icon: 'icon',
  color: 'color',
  workflow: 'workflow',
  defaultSection: 'default_section',
  wipLimit: 'wip_limit',
  showBadgeCount: 'show_badge_count',
  isInbox: 'is_inbox',
  isArchived: 'is_archived',
  sortOrder: 'sort_order',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toArea(row: Row): Area {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    name: readText(row.name),
    description: readNullableText(row.description),
    icon: readNullableText(row.icon),
    color: readText(row.color),
    workflow: readText(row.workflow),
    defaultSection: readText(row.default_section),
    wipLimit: readNullableNumber(row.wip_limit),
    showBadgeCount: readFlag(row.show_badge_count),
    isInbox: readFlag(row.is_inbox),
    isArchived: readFlag(row.is_archived),
    sortOrder: readNumber(row.sort_order),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertArea(db: SqlExecutor, area: Area): Promise<void> {
  await db.query(`INSERT INTO areas (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    area.id,
    area.ownerId,
    area.name,
    area.description,
    area.icon,
    area.color,
    area.workflow,
    area.defaultSection,
    area.wipLimit,
    area.showBadgeCount,
    area.isInbox,
    area.isArchived,
    area.sortOrder,
    area.isEncrypted,
    area.encryptionNonce,
    area.createdAt,
    area.updatedAt
  ])
}

export async function findArea(db: SqlExecutor, id: string): Promise<Area | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM areas WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toArea(row) : null
}

export async function listAreas(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<Area[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM areas ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM areas WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toArea)
}

export async function updateArea(db: SqlExecutor, id: string, changes: AreaChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE areas SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteArea(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM areas WHERE id = ?', [id])
}

const searchSortColumns = {
  sortOrder: 'sort_order',
  name: 'name',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchAreas(db: SqlExecutor, ownerId: string | null, input: SearchAreasInput): Promise<AreasSearchResult> {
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
  if (input.workflow !== undefined) {
    conditions.push('workflow = ?')
    params.push(input.workflow)
  }
  if (input.color !== undefined) {
    conditions.push('color = ?')
    params.push(input.color)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM areas${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM areas${where}`, params)
  const facets: AreasSearchResult['facets'] = {}
  const workflowFacet = await db.query<Row>(`SELECT workflow AS value, COUNT(*) AS count FROM areas${where} GROUP BY workflow ORDER BY count DESC, workflow ASC LIMIT 100`, params)
  facets.workflow = workflowFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const colorFacet = await db.query<Row>(`SELECT color AS value, COUNT(*) AS count FROM areas${where} GROUP BY color ORDER BY count DESC, color ASC LIMIT 100`, params)
  facets.color = colorFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toArea), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
