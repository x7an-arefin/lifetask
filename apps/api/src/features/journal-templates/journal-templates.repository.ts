import type { SearchJournalTemplatesInput, JournalTemplatesSearchResult } from './journal-templates.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { JournalTemplate, JournalTemplateChanges } from './journal-templates.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, name, content, is_default, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  name: 'name',
  content: 'content',
  isDefault: 'is_default',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toJournalTemplate(row: Row): JournalTemplate {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    name: readText(row.name),
    content: readText(row.content),
    isDefault: readFlag(row.is_default),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertJournalTemplate(db: SqlExecutor, journalTemplate: JournalTemplate): Promise<void> {
  await db.query(`INSERT INTO journal_templates (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    journalTemplate.id,
    journalTemplate.ownerId,
    journalTemplate.name,
    journalTemplate.content,
    journalTemplate.isDefault,
    journalTemplate.isEncrypted,
    journalTemplate.encryptionNonce,
    journalTemplate.createdAt,
    journalTemplate.updatedAt
  ])
}

export async function findJournalTemplate(db: SqlExecutor, id: string): Promise<JournalTemplate | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM journal_templates WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toJournalTemplate(row) : null
}

export async function listJournalTemplates(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<JournalTemplate[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM journal_templates ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM journal_templates WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toJournalTemplate)
}

export async function updateJournalTemplate(db: SqlExecutor, id: string, changes: JournalTemplateChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE journal_templates SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteJournalTemplate(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM journal_templates WHERE id = ?', [id])
}

const searchSortColumns = {
  name: 'name',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchJournalTemplates(db: SqlExecutor, ownerId: string | null, input: SearchJournalTemplatesInput): Promise<JournalTemplatesSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(name) LIKE ? ESCAPE '!' OR LOWER(content) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern)
  }
  if (input.name !== undefined) {
    conditions.push('name = ?')
    params.push(input.name)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM journal_templates${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM journal_templates${where}`, params)
  const facets: JournalTemplatesSearchResult['facets'] = {}
  const nameFacet = await db.query<Row>(`SELECT name AS value, COUNT(*) AS count FROM journal_templates${where} GROUP BY name ORDER BY count DESC, name ASC LIMIT 100`, params)
  facets.name = nameFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toJournalTemplate), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
