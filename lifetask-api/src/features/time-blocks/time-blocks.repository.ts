import type { SearchTimeBlocksInput, TimeBlocksSearchResult } from './time-blocks.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { TimeBlock, TimeBlockChanges } from './time-blocks.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, item_type, item_id, title, block_date, start_minute, duration_minutes, color, status, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  itemType: 'item_type',
  itemId: 'item_id',
  title: 'title',
  blockDate: 'block_date',
  startMinute: 'start_minute',
  durationMinutes: 'duration_minutes',
  color: 'color',
  status: 'status',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toTimeBlock(row: Row): TimeBlock {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    itemType: readText(row.item_type),
    itemId: readNullableText(row.item_id),
    title: readNullableText(row.title),
    blockDate: readText(row.block_date),
    startMinute: readNumber(row.start_minute),
    durationMinutes: readNumber(row.duration_minutes),
    color: readText(row.color),
    status: readText(row.status),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertTimeBlock(db: SqlExecutor, timeBlock: TimeBlock): Promise<void> {
  await db.query(`INSERT INTO time_blocks (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    timeBlock.id,
    timeBlock.ownerId,
    timeBlock.itemType,
    timeBlock.itemId,
    timeBlock.title,
    timeBlock.blockDate,
    timeBlock.startMinute,
    timeBlock.durationMinutes,
    timeBlock.color,
    timeBlock.status,
    timeBlock.isEncrypted,
    timeBlock.encryptionNonce,
    timeBlock.createdAt,
    timeBlock.updatedAt
  ])
}

export async function findTimeBlock(db: SqlExecutor, id: string): Promise<TimeBlock | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM time_blocks WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toTimeBlock(row) : null
}

export async function listTimeBlocks(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<TimeBlock[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM time_blocks ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM time_blocks WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toTimeBlock)
}

export async function updateTimeBlock(db: SqlExecutor, id: string, changes: TimeBlockChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE time_blocks SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteTimeBlock(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM time_blocks WHERE id = ?', [id])
}

const searchSortColumns = {
  blockDate: 'block_date',
  startMinute: 'start_minute',
  durationMinutes: 'duration_minutes',
  createdAt: 'created_at'
} as const

export async function searchTimeBlocks(db: SqlExecutor, ownerId: string | null, input: SearchTimeBlocksInput): Promise<TimeBlocksSearchResult> {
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
  if (input.blockDate !== undefined) {
    conditions.push('block_date = ?')
    params.push(input.blockDate)
  }
  if (input.itemType !== undefined) {
    conditions.push('item_type = ?')
    params.push(input.itemType)
  }
  if (input.itemId !== undefined) {
    conditions.push('item_id = ?')
    params.push(input.itemId)
  }
  if (input.status !== undefined) {
    conditions.push('status = ?')
    params.push(input.status)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM time_blocks${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM time_blocks${where}`, params)
  const facets: TimeBlocksSearchResult['facets'] = {}
  const blockDateFacet = await db.query<Row>(`SELECT block_date AS value, COUNT(*) AS count FROM time_blocks${where} GROUP BY block_date ORDER BY count DESC, block_date ASC LIMIT 100`, params)
  facets.blockDate = blockDateFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const itemTypeFacet = await db.query<Row>(`SELECT item_type AS value, COUNT(*) AS count FROM time_blocks${where} GROUP BY item_type ORDER BY count DESC, item_type ASC LIMIT 100`, params)
  facets.itemType = itemTypeFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const itemIdFacet = await db.query<Row>(`SELECT item_id AS value, COUNT(*) AS count FROM time_blocks${where} GROUP BY item_id ORDER BY count DESC, item_id ASC LIMIT 100`, params)
  facets.itemId = itemIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const statusFacet = await db.query<Row>(`SELECT status AS value, COUNT(*) AS count FROM time_blocks${where} GROUP BY status ORDER BY count DESC, status ASC LIMIT 100`, params)
  facets.status = statusFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toTimeBlock), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
