import type { SearchEmotionPresetsInput, EmotionPresetsSearchResult } from './emotion-presets.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { EmotionPreset, EmotionPresetChanges } from './emotion-presets.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, slug, name, category, valence, intensity, emoji, sort_order, created_at, updated_at'

const attributeColumns = {
  slug: 'slug',
  name: 'name',
  category: 'category',
  valence: 'valence',
  intensity: 'intensity',
  emoji: 'emoji',
  sortOrder: 'sort_order'
} as const

function toEmotionPreset(row: Row): EmotionPreset {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    slug: readText(row.slug),
    name: readText(row.name),
    category: readText(row.category),
    valence: readText(row.valence),
    intensity: readNumber(row.intensity),
    emoji: readNullableText(row.emoji),
    sortOrder: readNumber(row.sort_order),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertEmotionPreset(db: SqlExecutor, emotionPreset: EmotionPreset): Promise<void> {
  await db.query(`INSERT INTO emotion_presets (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    emotionPreset.id,
    emotionPreset.ownerId,
    emotionPreset.slug,
    emotionPreset.name,
    emotionPreset.category,
    emotionPreset.valence,
    emotionPreset.intensity,
    emotionPreset.emoji,
    emotionPreset.sortOrder,
    emotionPreset.createdAt,
    emotionPreset.updatedAt
  ])
}

export async function findEmotionPreset(db: SqlExecutor, id: string): Promise<EmotionPreset | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM emotion_presets WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toEmotionPreset(row) : null
}

export async function findEmotionPresetBySlug(db: SqlExecutor, value: string): Promise<EmotionPreset | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM emotion_presets WHERE slug = ?`, [value])
  const row = result.rows[0]
  return row ? toEmotionPreset(row) : null
}

export async function listEmotionPresets(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<EmotionPreset[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM emotion_presets ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM emotion_presets WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toEmotionPreset)
}

export async function updateEmotionPreset(db: SqlExecutor, id: string, changes: EmotionPresetChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE emotion_presets SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteEmotionPreset(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM emotion_presets WHERE id = ?', [id])
}

const searchSortColumns = {
  sortOrder: 'sort_order',
  name: 'name',
  intensity: 'intensity'
} as const

export async function searchEmotionPresets(db: SqlExecutor, ownerId: string | null, input: SearchEmotionPresetsInput): Promise<EmotionPresetsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(name) LIKE ? ESCAPE '!' OR LOWER(slug) LIKE ? ESCAPE '!' OR LOWER(category) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern, pattern)
  }
  if (input.category !== undefined) {
    conditions.push('category = ?')
    params.push(input.category)
  }
  if (input.valence !== undefined) {
    conditions.push('valence = ?')
    params.push(input.valence)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM emotion_presets${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM emotion_presets${where}`, params)
  const facets: EmotionPresetsSearchResult['facets'] = {}
  const categoryFacet = await db.query<Row>(`SELECT category AS value, COUNT(*) AS count FROM emotion_presets${where} GROUP BY category ORDER BY count DESC, category ASC LIMIT 100`, params)
  facets.category = categoryFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const valenceFacet = await db.query<Row>(`SELECT valence AS value, COUNT(*) AS count FROM emotion_presets${where} GROUP BY valence ORDER BY count DESC, valence ASC LIMIT 100`, params)
  facets.valence = valenceFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toEmotionPreset), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
