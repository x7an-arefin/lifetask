import type { SearchCalendarEventsInput, CalendarEventsSearchResult } from './calendar-events.schemas.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import type { CalendarEvent, CalendarEventChanges } from './calendar-events.schemas.js'

type Row = Record<string, unknown>

const columns = 'id, owner_id, connection_id, external_uid, title, description, location, event_date, start_at, end_at, is_all_day, video_provider, video_join_url, meeting_note_id, is_encrypted, encryption_nonce, created_at, updated_at'

const attributeColumns = {
  connectionId: 'connection_id',
  externalUid: 'external_uid',
  title: 'title',
  description: 'description',
  location: 'location',
  eventDate: 'event_date',
  startAt: 'start_at',
  endAt: 'end_at',
  isAllDay: 'is_all_day',
  videoProvider: 'video_provider',
  videoJoinUrl: 'video_join_url',
  meetingNoteId: 'meeting_note_id',
  isEncrypted: 'is_encrypted',
  encryptionNonce: 'encryption_nonce'
} as const

function toCalendarEvent(row: Row): CalendarEvent {
  return {
    id: readText(row.id),
    ownerId: readText(row.owner_id),
    connectionId: readText(row.connection_id),
    externalUid: readText(row.external_uid),
    title: readText(row.title),
    description: readNullableText(row.description),
    location: readNullableText(row.location),
    eventDate: readText(row.event_date),
    startAt: readNumber(row.start_at),
    endAt: readNumber(row.end_at),
    isAllDay: readFlag(row.is_all_day),
    videoProvider: readNullableText(row.video_provider),
    videoJoinUrl: readNullableText(row.video_join_url),
    meetingNoteId: readNullableText(row.meeting_note_id),
    isEncrypted: readFlag(row.is_encrypted),
    encryptionNonce: readNullableText(row.encryption_nonce),
    createdAt: readNumber(row.created_at),
    updatedAt: readNumber(row.updated_at)
  }
}

export async function insertCalendarEvent(db: SqlExecutor, calendarEvent: CalendarEvent): Promise<void> {
  await db.query(`INSERT INTO calendar_events (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
    calendarEvent.id,
    calendarEvent.ownerId,
    calendarEvent.connectionId,
    calendarEvent.externalUid,
    calendarEvent.title,
    calendarEvent.description,
    calendarEvent.location,
    calendarEvent.eventDate,
    calendarEvent.startAt,
    calendarEvent.endAt,
    calendarEvent.isAllDay,
    calendarEvent.videoProvider,
    calendarEvent.videoJoinUrl,
    calendarEvent.meetingNoteId,
    calendarEvent.isEncrypted,
    calendarEvent.encryptionNonce,
    calendarEvent.createdAt,
    calendarEvent.updatedAt
  ])
}

export async function findCalendarEvent(db: SqlExecutor, id: string): Promise<CalendarEvent | null> {
  const result = await db.query<Row>(`SELECT ${columns} FROM calendar_events WHERE id = ?`, [id])
  const row = result.rows[0]
  return row ? toCalendarEvent(row) : null
}

export async function listCalendarEvents(db: SqlExecutor, ownerId: string | null, limit: number, offset: number): Promise<CalendarEvent[]> {
  const result =
    ownerId === null
      ? await db.query<Row>(`SELECT ${columns} FROM calendar_events ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [limit, offset])
      : await db.query<Row>(`SELECT ${columns} FROM calendar_events WHERE owner_id = ? ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`, [ownerId, limit, offset])
  return result.rows.map(toCalendarEvent)
}

export async function updateCalendarEvent(db: SqlExecutor, id: string, changes: CalendarEventChanges, updatedAt: number): Promise<void> {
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
  await db.query(`UPDATE calendar_events SET ${assignments.join(', ')} WHERE id = ?`, values)
}

export async function deleteCalendarEvent(db: SqlExecutor, id: string): Promise<void> {
  await db.query('DELETE FROM calendar_events WHERE id = ?', [id])
}

const searchSortColumns = {
  startAt: 'start_at',
  endAt: 'end_at',
  eventDate: 'event_date',
  createdAt: 'created_at'
} as const

export async function searchCalendarEvents(db: SqlExecutor, ownerId: string | null, input: SearchCalendarEventsInput): Promise<CalendarEventsSearchResult> {
  const conditions: string[] = []
  const params: SqlValue[] = []
  if (ownerId !== null) {
    conditions.push('owner_id = ?')
    params.push(ownerId)
  }
  if (input.q !== '') {
    const pattern = '%' + input.q.toLowerCase().replace(/[!%_]/g, (char) => '!' + char) + '%'
    conditions.push("(LOWER(title) LIKE ? ESCAPE '!' OR LOWER(description) LIKE ? ESCAPE '!' OR LOWER(external_uid) LIKE ? ESCAPE '!')")
    params.push(pattern, pattern, pattern)
  }
  if (input.connectionId !== undefined) {
    conditions.push('connection_id = ?')
    params.push(input.connectionId)
  }
  if (input.eventDate !== undefined) {
    conditions.push('event_date = ?')
    params.push(input.eventDate)
  }
  if (input.videoProvider !== undefined) {
    conditions.push('video_provider = ?')
    params.push(input.videoProvider)
  }
  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : ''
  const order = input.order === 'asc' ? 'ASC' : 'DESC'
  const result = await db.query<Row>(`SELECT ${columns} FROM calendar_events${where} ORDER BY ${searchSortColumns[input.sort]} ${order}, id ASC LIMIT ? OFFSET ?`, [...params, input.limit, input.offset])
  const total = await db.query<Row>(`SELECT COUNT(*) AS count FROM calendar_events${where}`, params)
  const facets: CalendarEventsSearchResult['facets'] = {}
  const connectionIdFacet = await db.query<Row>(`SELECT connection_id AS value, COUNT(*) AS count FROM calendar_events${where} GROUP BY connection_id ORDER BY count DESC, connection_id ASC LIMIT 100`, params)
  facets.connectionId = connectionIdFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const eventDateFacet = await db.query<Row>(`SELECT event_date AS value, COUNT(*) AS count FROM calendar_events${where} GROUP BY event_date ORDER BY count DESC, event_date ASC LIMIT 100`, params)
  facets.eventDate = eventDateFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  const videoProviderFacet = await db.query<Row>(`SELECT video_provider AS value, COUNT(*) AS count FROM calendar_events${where} GROUP BY video_provider ORDER BY count DESC, video_provider ASC LIMIT 100`, params)
  facets.videoProvider = videoProviderFacet.rows.map((row) => ({ value: row.value === null ? null : readText(row.value), count: readNumber(row.count) }))
  return { items: result.rows.map(toCalendarEvent), total: readNumber(total.rows[0]?.count ?? 0), limit: input.limit, offset: input.offset, facets }
}
