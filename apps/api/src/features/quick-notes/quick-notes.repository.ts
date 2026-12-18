import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { QuickNote, QuickNoteChanges } from './quick-notes.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, content, last_promoted_target, last_promoted_id, last_promoted_at, revision, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  content: 'content',
  lastPromotedTarget: 'last_promoted_target',
  lastPromotedId: 'last_promoted_id',
  lastPromotedAt: 'last_promoted_at',
  revision: 'revision',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toQuickNote(row: Row): QuickNote {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    content: readText(row.content),
    lastPromotedTarget: readNullableText(row.last_promoted_target),
    lastPromotedId: readNullableText(row.last_promoted_id),
    lastPromotedAt: readNullableNumber(row.last_promoted_at),
    revision: readNumber(row.revision),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertQuickNote(db: SqlExecutor, quickNote: QuickNote): Promise<void> {
  await db.query(`INSERT INTO quick_notes (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    quickNote.id,
    quickNote.ownerId,
    quickNote.content,
    quickNote.lastPromotedTarget,
    quickNote.lastPromotedId,
    quickNote.lastPromotedAt,
    quickNote.revision,
    quickNote.isEncrypted,
    quickNote.encryptionNonce,
    quickNote.createdAt,
    quickNote.updatedAt
  ])
}

export async function findQuickNote(db: SqlExecutor, id: string): Promise<QuickNote | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM quick_notes WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toQuickNote(row) : null
}

export async function listQuickNotes(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<QuickNote[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM quick_notes ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM quick_notes WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toQuickNote)
}

export async function updateQuickNote(db: SqlExecutor, id: string, changes: QuickNoteChanges, updatedAt: number, expectedRevision: number): Promise<boolean> {
  const assignments: string[] = []
  const values: SqlValue[] = []
  for (const [key, column] of Object.entries(attributeColumns)) {
    const value = (changes as Record<string, SqlValue | undefined>)[key]
    if (value === undefined) continue
    assignments.push(`${column} = ?`)
    values.push(value)
  }
  assignments.push('updated_at = ?')
  values.push(updatedAt, id, expectedRevision)
  const result = await db.query(`UPDATE quick_notes SET ${assignments.join(', ')} WHERE id = ? AND revision = ?`, values)
  return result.rowCount !== 0
}

export async function deleteQuickNote(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM quick_notes WHERE id = ?', [id])
}
