import type { SearchContactsInput, ContactsSearchResult } from './contacts.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { Contact, ContactChanges } from './contacts.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, first_name, last_name, nickname, avatar_file_id, avatar_color, category, intention, reconnect_cadence, reconnect_interval_days, last_connected_at, next_reconnect_at, birthday, custom_fields_json, is_archived, source, source_id, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  firstName: 'first_name',
  lastName: 'last_name',
  nickname: 'nickname',
  avatarFileId: 'avatar_file_id',
  avatarColor: 'avatar_color',
  category: 'category',
  intention: 'intention',
  reconnectCadence: 'reconnect_cadence',
  reconnectIntervalDays: 'reconnect_interval_days',
  lastConnectedAt: 'last_connected_at',
  nextReconnectAt: 'next_reconnect_at',
  birthday: 'birthday',
  customFieldsJson: 'custom_fields_json',
  isArchived: 'is_archived',
  source: 'source',
  sourceId: 'source_id',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toContact(row: Row): Contact {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    firstName: readText(row.first_name),
    lastName: readNullableText(row.last_name),
    nickname: readNullableText(row.nickname),
    avatarFileId: readNullableText(row.avatar_file_id),
    avatarColor: readText(row.avatar_color),
    category: readText(row.category),
    intention: readText(row.intention),
    reconnectCadence: readNullableText(row.reconnect_cadence),
    reconnectIntervalDays: readNullableNumber(row.reconnect_interval_days),
    lastConnectedAt: readNullableNumber(row.last_connected_at),
    nextReconnectAt: readNullableNumber(row.next_reconnect_at),
    birthday: readNullableText(row.birthday),
    customFieldsJson: readNullableText(row.custom_fields_json),
    isArchived: readFlag(row.is_archived),
    source: readNullableText(row.source),
    sourceId: readNullableText(row.source_id),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertContact(db: SqlExecutor, contact: Contact): Promise<void> {
  await db.query(`INSERT INTO contacts (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    contact.id,
    contact.ownerId,
    contact.firstName,
    contact.lastName,
    contact.nickname,
    contact.avatarFileId,
    contact.avatarColor,
    contact.category,
    contact.intention,
    contact.reconnectCadence,
    contact.reconnectIntervalDays,
    contact.lastConnectedAt,
    contact.nextReconnectAt,
    contact.birthday,
    contact.customFieldsJson,
    contact.isArchived,
    contact.source,
    contact.sourceId,
    contact.isEncrypted,
    contact.encryptionNonce,
    contact.createdAt,
    contact.updatedAt
  ])
}

export async function findContact(db: SqlExecutor, id: string): Promise<Contact | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM contacts WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toContact(row) : null
}

export async function listContacts(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<Contact[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM contacts ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM contacts WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toContact)
}

export async function updateContact(db: SqlExecutor, id: string, changes: ContactChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE contacts SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteContact(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM contacts WHERE id = ?', [id])
}

const searchSortColumns = {
  nextReconnectAt: 'next_reconnect_at',
  lastConnectedAt: 'last_connected_at',
  firstName: 'first_name',
  birthday: 'birthday',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchContacts(db: SqlExecutor, ownerId: string | null, input: SearchContactsInput): Promise<ContactsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(first_name) LIKE ? ESCAPE '!' OR LOWER(last_name) LIKE ? ESCAPE '!' OR LOWER(nickname) LIKE ? ESCAPE '!' OR LOWER(custom_fields_json) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern, pattern, pattern)
  }
  if (input.category !== undefined) {
    conditions.push('category = ?')
    params.push(input.category)
  }
  if (input.intention !== undefined) {
    conditions.push('intention = ?')
    params.push(input.intention)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM contacts${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM contacts${where}`, params)
  const facets: ContactsSearchResult['facets'] = {}
  const categoryFacet = await db.query<Row>(`SELECT category AS value, COUNT(*) AS count FROM contacts${where} GROUP BY category ORDER BY count DESC, category ASC LIMIT 100`, params)
  facets.category = categoryFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const intentionFacet = await db.query<Row>(`SELECT intention AS value, COUNT(*) AS count FROM contacts${where} GROUP BY intention ORDER BY count DESC, intention ASC LIMIT 100`, params)
  facets.intention = intentionFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toContact), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
