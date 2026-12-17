import type { SearchNotesInput, NotesSearchResult } from './notes.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { Note, NoteChanges } from './notes.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, notebook_id, title, content, tags_json, is_pinned, is_template, is_archived, calendar_event_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  notebookId: 'notebook_id',
  title: 'title',
  content: 'content',
  tagsJson: 'tags_json',
  isPinned: 'is_pinned',
  isTemplate: 'is_template',
  isArchived: 'is_archived',
  calendarEventId: 'calendar_event_id',
  source: 'source',
  sourceId: 'source_id',
  wordCount: 'word_count',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toNote(row: Row): Note {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    notebookId: readNullableText(row.notebook_id),
    title: readText(row.title),
    content: readText(row.content),
    tagsJson: readNullableText(row.tags_json),
    isPinned: readFlag(row.is_pinned),
    isTemplate: readFlag(row.is_template),
    isArchived: readFlag(row.is_archived),
    calendarEventId: readNullableText(row.calendar_event_id),
    source: readNullableText(row.source),
    sourceId: readNullableText(row.source_id),
    wordCount: readNumber(row.word_count),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertNote(db: SqlExecutor, note: Note): Promise<void> {
  await db.query(`INSERT INTO notes (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    note.id,
    note.ownerId,
    note.notebookId,
    note.title,
    note.content,
    note.tagsJson,
    note.isPinned,
    note.isTemplate,
    note.isArchived,
    note.calendarEventId,
    note.source,
    note.sourceId,
    note.wordCount,
    note.isEncrypted,
    note.encryptionNonce,
    note.createdAt,
    note.updatedAt
  ])
}

export async function findNote(db: SqlExecutor, id: string): Promise<Note | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM notes WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toNote(row) : null
}

export async function listNotes(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<Note[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM notes ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM notes WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toNote)
}

export async function updateNote(db: SqlExecutor, id: string, changes: NoteChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE notes SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteNote(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM notes WHERE id = ?', [id])
}

const searchSortColumns = {
  title: 'title',
  wordCount: 'word_count',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchNotes(db: SqlExecutor, ownerId: string | null, input: SearchNotesInput): Promise<NotesSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(title) LIKE ? ESCAPE '!' OR LOWER(content) LIKE ? ESCAPE '!' OR LOWER(tags_json) LIKE ? ESCAPE '!' OR LOWER(source_id) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern, pattern, pattern)
  }
  if (input.notebookId !== undefined) {
    conditions.push('notebook_id = ?')
    params.push(input.notebookId)
  }
  if (input.source !== undefined) {
    conditions.push('source = ?')
    params.push(input.source)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM notes${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM notes${where}`, params)
  const facets: NotesSearchResult['facets'] = {}
  const notebookIdFacet = await db.query<Row>(`SELECT notebook_id AS value, COUNT(*) AS count FROM notes${where} GROUP BY notebook_id ORDER BY count DESC, notebook_id ASC LIMIT 100`, params)
  facets.notebookId = notebookIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const sourceFacet = await db.query<Row>(`SELECT source AS value, COUNT(*) AS count FROM notes${where} GROUP BY source ORDER BY count DESC, source ASC LIMIT 100`, params)
  facets.source = sourceFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toNote), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
