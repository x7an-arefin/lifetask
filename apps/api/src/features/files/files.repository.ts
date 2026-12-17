import type { SqlExecutor } from '../../core/ports/database.js'
import { readNumber, readText } from '../../shared/rows.js'
import type { FileStatus, StoredFile } from './files.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, storage_key, filename, content_type, size_bytes, status, created_at, updated_at'

function toFile(row: Row): StoredFile {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    storageKey: readText(row.storage_key),
    filename: readText(row.filename),
    contentType: readText(row.content_type),
    sizeBytes: readNumber(row.size_bytes),
    status: readText(row.status) as FileStatus,
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertFile(db: SqlExecutor, file: StoredFile): Promise<void> {
  await db.query(`INSERT INTO files (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    file.id,
    file.ownerId,
    file.storageKey,
    file.filename,
    file.contentType,
    file.sizeBytes,
    file.status,
    file.createdAt,
    file.updatedAt
  ])
}

export async function findFile(db: SqlExecutor, id: string): Promise<StoredFile | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM files WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toFile(row) : null
}

export async function findFileByKey(db: SqlExecutor, storageKey: string): Promise<StoredFile | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM files WHERE storage_key = ?`, [storageKey])
  const row = result.rows[0]
  return row ? toFile(row) : null
}

export async function setFileStatus(db: SqlExecutor, id: string, status: FileStatus, updatedAt: number): Promise<void> {
  await db.query('UPDATE files SET status = ?, updated_at = ? WHERE id = ?', [status, updatedAt, id])
}

export async function deleteFile(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM files WHERE id = ?', [id])
}
