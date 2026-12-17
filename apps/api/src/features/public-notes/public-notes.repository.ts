import type { SearchPublicNotesInput, PublicNotesSearchResult } from './public-notes.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNumber, readText } from '../../shared/rows.js'
import type { PublicNote, PublicNoteChanges } from './public-notes.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, note_id, share_slug, title, content, is_active, expires_at, view_count, published_at, created_at, updated_at'

const attributeColumns = {
  noteId: 'note_id',
  shareSlug: 'share_slug',
  title: 'title',
  content: 'content',
  isActive: 'is_active',
  expiresAt: 'expires_at',
  viewCount: 'view_count',
  publishedAt: 'published_at'
} as const

function toPublicNote(row: Row): PublicNote {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    noteId: readText(row.note_id),
    shareSlug: readText(row.share_slug),
    title: readText(row.title),
    content: readText(row.content),
    isActive: readFlag(row.is_active),
    expiresAt: readNullableNumber(row.expires_at),
    viewCount: readNumber(row.view_count),
    publishedAt: readNumber(row.published_at),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertPublicNote(db: SqlExecutor, publicNote: PublicNote): Promise<void> {
  await db.query(`INSERT INTO public_notes (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    publicNote.id,
    publicNote.ownerId,
    publicNote.noteId,
    publicNote.shareSlug,
    publicNote.title,
    publicNote.content,
    publicNote.isActive,
    publicNote.expiresAt,
    publicNote.viewCount,
    publicNote.publishedAt,
    publicNote.createdAt,
    publicNote.updatedAt
  ])
}

export async function findPublicNote(db: SqlExecutor, id: string): Promise<PublicNote | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM public_notes WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toPublicNote(row) : null
}

export async function listPublicNotes(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<PublicNote[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM public_notes ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM public_notes WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toPublicNote)
}

export async function updatePublicNote(db: SqlExecutor, id: string, changes: PublicNoteChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE public_notes SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deletePublicNote(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM public_notes WHERE id = ?', [id])
}

const searchSortColumns = {
  publishedAt: 'published_at',
  viewCount: 'view_count',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchPublicNotes(db: SqlExecutor, ownerId: string | null, input: SearchPublicNotesInput): Promise<PublicNotesSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(title) LIKE ? ESCAPE '!' OR LOWER(share_slug) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern)
  }
  if (input.noteId !== undefined) {
    conditions.push('note_id = ?')
    params.push(input.noteId)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM public_notes${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM public_notes${where}`, params)
  const facets: PublicNotesSearchResult['facets'] = {}
  const noteIdFacet = await db.query<Row>(`SELECT note_id AS value, COUNT(*) AS count FROM public_notes${where} GROUP BY note_id ORDER BY count DESC, note_id ASC LIMIT 100`, params)
  facets.noteId = noteIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toPublicNote), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
