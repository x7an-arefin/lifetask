import type { SearchWellbeingCheckinsInput, WellbeingCheckinsSearchResult } from './wellbeing-checkins.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { WellbeingCheckin, WellbeingCheckinChanges } from './wellbeing-checkins.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, checkin_date, mood_score, energy_score, stress_score, emotions_json, note, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  checkinDate: 'checkin_date',
  moodScore: 'mood_score',
  energyScore: 'energy_score',
  stressScore: 'stress_score',
  emotionsJson: 'emotions_json',
  note: 'note',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toWellbeingCheckin(row: Row): WellbeingCheckin {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    checkinDate: readText(row.checkin_date),
    moodScore: readNullableNumber(row.mood_score),
    energyScore: readNullableNumber(row.energy_score),
    stressScore: readNullableNumber(row.stress_score),
    emotionsJson: readNullableText(row.emotions_json),
    note: readNullableText(row.note),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertWellbeingCheckin(db: SqlExecutor, wellbeingCheckin: WellbeingCheckin): Promise<void> {
  await db.query(`INSERT INTO wellbeing_checkins (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    wellbeingCheckin.id,
    wellbeingCheckin.ownerId,
    wellbeingCheckin.checkinDate,
    wellbeingCheckin.moodScore,
    wellbeingCheckin.energyScore,
    wellbeingCheckin.stressScore,
    wellbeingCheckin.emotionsJson,
    wellbeingCheckin.note,
    wellbeingCheckin.isEncrypted,
    wellbeingCheckin.encryptionNonce,
    wellbeingCheckin.createdAt,
    wellbeingCheckin.updatedAt
  ])
}

export async function findWellbeingCheckin(db: SqlExecutor, id: string): Promise<WellbeingCheckin | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM wellbeing_checkins WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toWellbeingCheckin(row) : null
}

export async function listWellbeingCheckins(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<WellbeingCheckin[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM wellbeing_checkins ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM wellbeing_checkins WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toWellbeingCheckin)
}

export async function updateWellbeingCheckin(db: SqlExecutor, id: string, changes: WellbeingCheckinChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE wellbeing_checkins SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteWellbeingCheckin(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM wellbeing_checkins WHERE id = ?', [id])
}

const searchSortColumns = {
  checkinDate: 'checkin_date',
  moodScore: 'mood_score',
  energyScore: 'energy_score',
  stressScore: 'stress_score',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const

export async function searchWellbeingCheckins(db: SqlExecutor, ownerId: string | null, input: SearchWellbeingCheckinsInput): Promise<WellbeingCheckinsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(checkin_date) LIKE ? ESCAPE '!' OR LOWER(emotions_json) LIKE ? ESCAPE '!' OR LOWER(note) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern, pattern)
  }
  if (input.checkinDate !== undefined) {
    conditions.push('checkin_date = ?')
    params.push(input.checkinDate)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM wellbeing_checkins${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM wellbeing_checkins${where}`, params)
  const facets: WellbeingCheckinsSearchResult['facets'] = {}
  const checkinDateFacet = await db.query<Row>(`SELECT checkin_date AS value, COUNT(*) AS count FROM wellbeing_checkins${where} GROUP BY checkin_date ORDER BY count DESC, checkin_date ASC LIMIT 100`, params)
  facets.checkinDate = checkinDateFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toWellbeingCheckin), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
