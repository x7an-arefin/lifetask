import type { SearchAccessTokensInput, AccessTokensSearchResult } from './access-tokens.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNumber, readText } from '../../shared/rows.js'
import type { AccessToken, AccessTokenChanges } from './access-tokens.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, name, token_prefix, token_hash, scopes, last_used_at, expires_at, is_revoked, revoked_at, created_at, updated_at'

const attributeColumns = {
  name: 'name',
  tokenPrefix: 'token_prefix',
  tokenHash: 'token_hash',
  scopes: 'scopes',
  lastUsedAt: 'last_used_at',
  expiresAt: 'expires_at',
  isRevoked: 'is_revoked',
  revokedAt: 'revoked_at'
} as const

function toAccessToken(row: Row): AccessToken {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    name: readText(row.name),
    tokenPrefix: readText(row.token_prefix),
    tokenHash: readText(row.token_hash),
    scopes: readText(row.scopes),
    lastUsedAt: readNullableNumber(row.last_used_at),
    expiresAt: readNullableNumber(row.expires_at),
    isRevoked: readFlag(row.is_revoked),
    revokedAt: readNullableNumber(row.revoked_at),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertAccessToken(db: SqlExecutor, accessToken: AccessToken): Promise<void> {
  await db.query(`INSERT INTO access_tokens (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    accessToken.id,
    accessToken.ownerId,
    accessToken.name,
    accessToken.tokenPrefix,
    accessToken.tokenHash,
    accessToken.scopes,
    accessToken.lastUsedAt,
    accessToken.expiresAt,
    accessToken.isRevoked,
    accessToken.revokedAt,
    accessToken.createdAt,
    accessToken.updatedAt
  ])
}

export async function findAccessToken(db: SqlExecutor, id: string): Promise<AccessToken | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM access_tokens WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toAccessToken(row) : null
}

export async function listAccessTokens(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<AccessToken[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM access_tokens ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM access_tokens WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toAccessToken)
}

export async function updateAccessToken(db: SqlExecutor, id: string, changes: AccessTokenChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE access_tokens SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteAccessToken(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM access_tokens WHERE id = ?', [id])
}

const searchSortColumns = {
  lastUsedAt: 'last_used_at',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchAccessTokens(db: SqlExecutor, ownerId: string | null, input: SearchAccessTokensInput): Promise<AccessTokensSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(name) LIKE ? ESCAPE '!' OR LOWER(token_prefix) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern)
  }
  if (input.scopes !== undefined) {
    conditions.push('scopes = ?')
    params.push(input.scopes)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM access_tokens${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM access_tokens${where}`, params)
  const facets: AccessTokensSearchResult['facets'] = {}
  const scopesFacet = await db.query<Row>(`SELECT scopes AS value, COUNT(*) AS count FROM access_tokens${where} GROUP BY scopes ORDER BY count DESC, scopes ASC LIMIT 100`, params)
  facets.scopes = scopesFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toAccessToken), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
