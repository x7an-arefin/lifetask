import type { SearchNotebooksInput, NotebooksSearchResult } from './notebooks.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { Notebook, NotebookChanges } from './notebooks.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, name, icon, color, sort_by, sort_order_dir, is_pin_locked, pin_hash, sort_order, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  name: 'name',
  icon: 'icon',
  color: 'color',
  sortBy: 'sort_by',
  sortOrderDir: 'sort_order_dir',
  isPinLocked: 'is_pin_locked',
  pinHash: 'pin_hash',
  sortOrder: 'sort_order',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toNotebook(row: Row): Notebook {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    name: readText(row.name),
    icon: readNullableText(row.icon),
    color: readNullableText(row.color),
    sortBy: readText(row.sort_by),
    sortOrderDir: readText(row.sort_order_dir),
    isPinLocked: readFlag(row.is_pin_locked),
    pinHash: readNullableText(row.pin_hash),
    sortOrder: readNumber(row.sort_order),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertNotebook(db: SqlExecutor, notebook: Notebook): Promise<void> {
  await db.query(`INSERT INTO notebooks (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    notebook.id,
    notebook.ownerId,
    notebook.name,
    notebook.icon,
    notebook.color,
    notebook.sortBy,
    notebook.sortOrderDir,
    notebook.isPinLocked,
    notebook.pinHash,
    notebook.sortOrder,
    notebook.isEncrypted,
    notebook.encryptionNonce,
    notebook.createdAt,
    notebook.updatedAt
  ])
}

export async function findNotebook(db: SqlExecutor, id: string): Promise<Notebook | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM notebooks WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toNotebook(row) : null
}

export async function listNotebooks(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<Notebook[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM notebooks ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM notebooks WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toNotebook)
}

export async function updateNotebook(db: SqlExecutor, id: string, changes: NotebookChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE notebooks SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteNotebook(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM notebooks WHERE id = ?', [id])
}

const searchSortColumns = {
  sortOrder: 'sort_order',
  name: 'name',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchNotebooks(db: SqlExecutor, ownerId: string | null, input: SearchNotebooksInput): Promise<NotebooksSearchResult> {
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
  if (input.sortBy !== undefined) {
    conditions.push('sort_by = ?')
    params.push(input.sortBy)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM notebooks${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM notebooks${where}`, params)
  const facets: NotebooksSearchResult['facets'] = {}
  const colorFacet = await db.query<Row>(`SELECT color AS value, COUNT(*) AS count FROM notebooks${where} GROUP BY color ORDER BY count DESC, color ASC LIMIT 100`, params)
  facets.color = colorFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const sortByFacet = await db.query<Row>(`SELECT sort_by AS value, COUNT(*) AS count FROM notebooks${where} GROUP BY sort_by ORDER BY count DESC, sort_by ASC LIMIT 100`, params)
  facets.sortBy = sortByFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toNotebook), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
