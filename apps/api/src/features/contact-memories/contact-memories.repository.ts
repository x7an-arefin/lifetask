import type { SearchContactMemoriesInput, ContactMemoriesSearchResult } from './contact-memories.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { ContactMemory, ContactMemoryChanges } from './contact-memories.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, contact_id, memory_date, kind, content, is_happy_memory, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  contactId: 'contact_id',
  memoryDate: 'memory_date',
  kind: 'kind',
  content: 'content',
  isHappyMemory: 'is_happy_memory',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toContactMemory(row: Row): ContactMemory {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    contactId: readText(row.contact_id),
    memoryDate: readText(row.memory_date),
    kind: readText(row.kind),
    content: readText(row.content),
    isHappyMemory: readFlag(row.is_happy_memory),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertContactMemory(db: SqlExecutor, contactMemory: ContactMemory): Promise<void> {
  await db.query(`INSERT INTO contact_memories (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    contactMemory.id,
    contactMemory.ownerId,
    contactMemory.contactId,
    contactMemory.memoryDate,
    contactMemory.kind,
    contactMemory.content,
    contactMemory.isHappyMemory,
    contactMemory.isEncrypted,
    contactMemory.encryptionNonce,
    contactMemory.createdAt,
    contactMemory.updatedAt
  ])
}

export async function findContactMemory(db: SqlExecutor, id: string): Promise<ContactMemory | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM contact_memories WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toContactMemory(row) : null
}

export async function listContactMemories(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<ContactMemory[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM contact_memories ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM contact_memories WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toContactMemory)
}

export async function updateContactMemory(db: SqlExecutor, id: string, changes: ContactMemoryChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE contact_memories SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteContactMemory(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM contact_memories WHERE id = ?', [id])
}

const searchSortColumns = {
  memoryDate: 'memory_date',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchContactMemories(db: SqlExecutor, ownerId: string | null, input: SearchContactMemoriesInput): Promise<ContactMemoriesSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(content) LIKE ? ESCAPE '!' OR LOWER(memory_date) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern)
  }
  if (input.contactId !== undefined) {
    conditions.push('contact_id = ?')
    params.push(input.contactId)
  }
  if (input.kind !== undefined) {
    conditions.push('kind = ?')
    params.push(input.kind)
  }
  if (input.memoryDate !== undefined) {
    conditions.push('memory_date = ?')
    params.push(input.memoryDate)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM contact_memories${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM contact_memories${where}`, params)
  const facets: ContactMemoriesSearchResult['facets'] = {}
  const contactIdFacet = await db.query<Row>(`SELECT contact_id AS value, COUNT(*) AS count FROM contact_memories${where} GROUP BY contact_id ORDER BY count DESC, contact_id ASC LIMIT 100`, params)
  facets.contactId = contactIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const kindFacet = await db.query<Row>(`SELECT kind AS value, COUNT(*) AS count FROM contact_memories${where} GROUP BY kind ORDER BY count DESC, kind ASC LIMIT 100`, params)
  facets.kind = kindFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const memoryDateFacet = await db.query<Row>(`SELECT memory_date AS value, COUNT(*) AS count FROM contact_memories${where} GROUP BY memory_date ORDER BY count DESC, memory_date ASC LIMIT 100`, params)
  facets.memoryDate = memoryDateFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toContactMemory), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
