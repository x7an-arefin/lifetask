import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { UserVault, UserVaultChanges } from './user-vaults.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, algorithm, kdf_algorithm, kdf_salt, public_key, encrypted_private_key, encrypted_private_key_nonce, recovery_kit_configured, recovery_kit_verified_at, inbound_email_alias, inbound_email_area_id, key_version, created_at, updated_at'

const attributeColumns = {
  algorithm: 'algorithm',
  kdfAlgorithm: 'kdf_algorithm',
  kdfSalt: 'kdf_salt',
  publicKey: 'public_key',
  encryptedPrivateKey: 'encrypted_private_key',
  encryptedPrivateKeyNonce: 'encrypted_private_key_nonce',
  recoveryKitConfigured: 'recovery_kit_configured',
  recoveryKitVerifiedAt: 'recovery_kit_verified_at',
  inboundEmailAlias: 'inbound_email_alias',
  inboundEmailAreaId: 'inbound_email_area_id',
  keyVersion: 'key_version'
} as const

function toUserVault(row: Row): UserVault {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    algorithm: readText(row.algorithm),
    kdfAlgorithm: readText(row.kdf_algorithm),
    kdfSalt: readText(row.kdf_salt),
    publicKey: readText(row.public_key),
    encryptedPrivateKey: readNullableText(row.encrypted_private_key),
    encryptedPrivateKeyNonce: readNullableText(row.encrypted_private_key_nonce),
    recoveryKitConfigured: readFlag(row.recovery_kit_configured),
    recoveryKitVerifiedAt: readNullableNumber(row.recovery_kit_verified_at),
    inboundEmailAlias: readNullableText(row.inbound_email_alias),
    inboundEmailAreaId: readNullableText(row.inbound_email_area_id),
    keyVersion: readNumber(row.key_version),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertUserVault(db: SqlExecutor, userVault: UserVault): Promise<void> {
  await db.query(`INSERT INTO user_vaults (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    userVault.id,
    userVault.ownerId,
    userVault.algorithm,
    userVault.kdfAlgorithm,
    userVault.kdfSalt,
    userVault.publicKey,
    userVault.encryptedPrivateKey,
    userVault.encryptedPrivateKeyNonce,
    userVault.recoveryKitConfigured,
    userVault.recoveryKitVerifiedAt,
    userVault.inboundEmailAlias,
    userVault.inboundEmailAreaId,
    userVault.keyVersion,
    userVault.createdAt,
    userVault.updatedAt
  ])
}

export async function findUserVault(db: SqlExecutor, id: string): Promise<UserVault | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM user_vaults WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toUserVault(row) : null
}

export async function listUserVaults(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<UserVault[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM user_vaults ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM user_vaults WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toUserVault)
}

export async function updateUserVault(db: SqlExecutor, id: string, changes: UserVaultChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE user_vaults SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteUserVault(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM user_vaults WHERE id = ?', [id])
}
