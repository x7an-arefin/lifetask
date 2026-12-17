import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { UserPreference, UserPreferenceChanges } from './user-preferences.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, appearance, light_accent_color, default_task_time_block_minutes, default_focus_minutes, wip_limit, highlight_next_urgent, show_area_badges, timer_bell_enabled, extract_task_links, dim_sidebar_when_idle, habit_grid_density, mood_timeframe, journal_pin_locked, journal_pin_hash, contacts_pin_locked, contacts_pin_hash, sync_mode, sync_server_url, weather_location, weather_unit, timezone, created_at, updated_at'

const attributeColumns = {
  appearance: 'appearance',
  lightAccentColor: 'light_accent_color',
  defaultTaskTimeBlockMinutes: 'default_task_time_block_minutes',
  defaultFocusMinutes: 'default_focus_minutes',
  wipLimit: 'wip_limit',
  highlightNextUrgent: 'highlight_next_urgent',
  showAreaBadges: 'show_area_badges',
  timerBellEnabled: 'timer_bell_enabled',
  extractTaskLinks: 'extract_task_links',
  dimSidebarWhenIdle: 'dim_sidebar_when_idle',
  habitGridDensity: 'habit_grid_density',
  moodTimeframe: 'mood_timeframe',
  journalPinLocked: 'journal_pin_locked',
  journalPinHash: 'journal_pin_hash',
  contactsPinLocked: 'contacts_pin_locked',
  contactsPinHash: 'contacts_pin_hash',
  syncMode: 'sync_mode',
  syncServerUrl: 'sync_server_url',
  weatherLocation: 'weather_location',
  weatherUnit: 'weather_unit',
  timezone: 'timezone'
} as const

function toUserPreference(row: Row): UserPreference {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    appearance: readText(row.appearance),
    lightAccentColor: readText(row.light_accent_color),
    defaultTaskTimeBlockMinutes: readNumber(row.default_task_time_block_minutes),
    defaultFocusMinutes: readNumber(row.default_focus_minutes),
    wipLimit: readNumber(row.wip_limit),
    highlightNextUrgent: readFlag(row.highlight_next_urgent),
    showAreaBadges: readFlag(row.show_area_badges),
    timerBellEnabled: readFlag(row.timer_bell_enabled),
    extractTaskLinks: readFlag(row.extract_task_links),
    dimSidebarWhenIdle: readFlag(row.dim_sidebar_when_idle),
    habitGridDensity: readText(row.habit_grid_density),
    moodTimeframe: readText(row.mood_timeframe),
    journalPinLocked: readFlag(row.journal_pin_locked),
    journalPinHash: readNullableText(row.journal_pin_hash),
    contactsPinLocked: readFlag(row.contacts_pin_locked),
    contactsPinHash: readNullableText(row.contacts_pin_hash),
    syncMode: readText(row.sync_mode),
    syncServerUrl: readNullableText(row.sync_server_url),
    weatherLocation: readNullableText(row.weather_location),
    weatherUnit: readText(row.weather_unit),
    timezone: readText(row.timezone),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertUserPreference(db: SqlExecutor, userPreference: UserPreference): Promise<void> {
  await db.query(`INSERT INTO user_preferences (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    userPreference.id,
    userPreference.ownerId,
    userPreference.appearance,
    userPreference.lightAccentColor,
    userPreference.defaultTaskTimeBlockMinutes,
    userPreference.defaultFocusMinutes,
    userPreference.wipLimit,
    userPreference.highlightNextUrgent,
    userPreference.showAreaBadges,
    userPreference.timerBellEnabled,
    userPreference.extractTaskLinks,
    userPreference.dimSidebarWhenIdle,
    userPreference.habitGridDensity,
    userPreference.moodTimeframe,
    userPreference.journalPinLocked,
    userPreference.journalPinHash,
    userPreference.contactsPinLocked,
    userPreference.contactsPinHash,
    userPreference.syncMode,
    userPreference.syncServerUrl,
    userPreference.weatherLocation,
    userPreference.weatherUnit,
    userPreference.timezone,
    userPreference.createdAt,
    userPreference.updatedAt
  ])
}

export async function findUserPreference(db: SqlExecutor, id: string): Promise<UserPreference | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM user_preferences WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toUserPreference(row) : null
}

export async function listUserPreferences(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<UserPreference[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM user_preferences ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM user_preferences WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toUserPreference)
}

export async function updateUserPreference(db: SqlExecutor, id: string, changes: UserPreferenceChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE user_preferences SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteUserPreference(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM user_preferences WHERE id = ?', [id])
}
