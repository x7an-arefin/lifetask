import type { SearchJournalEntriesInput, JournalEntriesSearchResult } from './journal-entries.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { JournalEntry, JournalEntryChanges } from './journal-entries.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, entry_date, year_month, year, title, content, is_happy_memory, happy_memory_excerpt, template_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  entryDate: 'entry_date',
  yearMonth: 'year_month',
  year: 'year',
  title: 'title',
  content: 'content',
  isHappyMemory: 'is_happy_memory',
  happyMemoryExcerpt: 'happy_memory_excerpt',
  templateId: 'template_id',
  source: 'source',
  sourceId: 'source_id',
  wordCount: 'word_count',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toJournalEntry(row: Row): JournalEntry {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    entryDate: readText(row.entry_date),
    yearMonth: readText(row.year_month),
    year: readText(row.year),
    title: readNullableText(row.title),
    content: readText(row.content),
    isHappyMemory: readFlag(row.is_happy_memory),
    happyMemoryExcerpt: readNullableText(row.happy_memory_excerpt),
    templateId: readNullableText(row.template_id),
    source: readNullableText(row.source),
    sourceId: readNullableText(row.source_id),
    wordCount: readNumber(row.word_count),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertJournalEntry(db: SqlExecutor, journalEntry: JournalEntry): Promise<void> {
  await db.query(`INSERT INTO journal_entries (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    journalEntry.id,
    journalEntry.ownerId,
    journalEntry.entryDate,
    journalEntry.yearMonth,
    journalEntry.year,
    journalEntry.title,
    journalEntry.content,
    journalEntry.isHappyMemory,
    journalEntry.happyMemoryExcerpt,
    journalEntry.templateId,
    journalEntry.source,
    journalEntry.sourceId,
    journalEntry.wordCount,
    journalEntry.isEncrypted,
    journalEntry.encryptionNonce,
    journalEntry.createdAt,
    journalEntry.updatedAt
  ])
}

export async function findJournalEntry(db: SqlExecutor, id: string): Promise<JournalEntry | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM journal_entries WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toJournalEntry(row) : null
}

export async function listJournalEntries(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<JournalEntry[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM journal_entries ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM journal_entries WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toJournalEntry)
}

export async function updateJournalEntry(db: SqlExecutor, id: string, changes: JournalEntryChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE journal_entries SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteJournalEntry(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM journal_entries WHERE id = ?', [id])
}

const searchSortColumns = {
  entryDate: 'entry_date',
  wordCount: 'word_count',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchJournalEntries(db: SqlExecutor, ownerId: string | null, input: SearchJournalEntriesInput): Promise<JournalEntriesSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(title) LIKE ? ESCAPE '!' OR LOWER(content) LIKE ? ESCAPE '!' OR LOWER(happy_memory_excerpt) LIKE ? ESCAPE '!' OR LOWER(entry_date) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern, pattern, pattern)
  }
  if (input.entryDate !== undefined) {
    conditions.push('entry_date = ?')
    params.push(input.entryDate)
  }
  if (input.yearMonth !== undefined) {
    conditions.push('year_month = ?')
    params.push(input.yearMonth)
  }
  if (input.year !== undefined) {
    conditions.push('year = ?')
    params.push(input.year)
  }
  if (input.source !== undefined) {
    conditions.push('source = ?')
    params.push(input.source)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM journal_entries${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM journal_entries${where}`, params)
  const facets: JournalEntriesSearchResult['facets'] = {}
  const entryDateFacet = await db.query<Row>(`SELECT entry_date AS value, COUNT(*) AS count FROM journal_entries${where} GROUP BY entry_date ORDER BY count DESC, entry_date ASC LIMIT 100`, params)
  facets.entryDate = entryDateFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const yearMonthFacet = await db.query<Row>(`SELECT year_month AS value, COUNT(*) AS count FROM journal_entries${where} GROUP BY year_month ORDER BY count DESC, year_month ASC LIMIT 100`, params)
  facets.yearMonth = yearMonthFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const yearFacet = await db.query<Row>(`SELECT year AS value, COUNT(*) AS count FROM journal_entries${where} GROUP BY year ORDER BY count DESC, year ASC LIMIT 100`, params)
  facets.year = yearFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const sourceFacet = await db.query<Row>(`SELECT source AS value, COUNT(*) AS count FROM journal_entries${where} GROUP BY source ORDER BY count DESC, source ASC LIMIT 100`, params)
  facets.source = sourceFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toJournalEntry), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
