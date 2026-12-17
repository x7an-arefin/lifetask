import type { Context } from 'hono'
import { Controller, Ctx, Get, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import { newId } from '../../shared/ids.js'
import { countWords, currentUtcMinutes, dayOfWeekKey, isoWeekKey, parseClockMinutes, toIsoDate } from '../../shared/lifetask.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import { Clock } from '../../shared/time.js'
import { plannerPost } from './daily-planner.post.js'
import { preDayPlan, prePromoteQuickNote, preSpawnMeetingNote } from './daily-planner.pre.js'
import type {
  DayEventItem,
  DayPlanOutput,
  DayQuery,
  DayTimeBlockItem,
  NextHabitItem,
  PromoteQuickNoteInput,
  PromoteQuickNoteOutput,
  SpawnMeetingNoteInput,
  SpawnMeetingNoteOutput
} from './daily-planner.schemas.js'

type Row = Record<string, unknown>

@Controller('daily-planner')
export class DailyPlannerController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly dayOp: OperationDefinition<DayQuery, DayPlanOutput, DayPlanOutput> = {
    name: 'daily-planner.day',
    mode: 'read',
    security: { auth: 'session' },
    pre: preDayPlan,
    controller: (context) => this.getDay(context),
    post: plannerPost(200)
  }

  private readonly promoteOp: OperationDefinition<PromoteQuickNoteInput, PromoteQuickNoteOutput, PromoteQuickNoteOutput> = {
    name: 'daily-planner.promote-quick-note',
    mode: 'write',
    security: { auth: 'session' },
    pre: prePromoteQuickNote,
    controller: (context) => this.promoteQuickNote(context),
    post: plannerPost(201)
  }

  private readonly meetingNoteOp: OperationDefinition<SpawnMeetingNoteInput, SpawnMeetingNoteOutput, SpawnMeetingNoteOutput> = {
    name: 'daily-planner.spawn-meeting-note',
    mode: 'write',
    security: { auth: 'session' },
    pre: preSpawnMeetingNote,
    controller: (context) => this.spawnMeetingNote(context),
    post: plannerPost(201)
  }

  /**
   * @openapi
   * /daily-planner/day:
   *   get:
   *     tags: [Daily Planner]
   *     summary: Fetch the unified daily timeline with external events, time blocks and the smart Next Habit card
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: date
   *         schema:
   *           type: string
   *       - in: query
   *         name: nowMinutes
   *         schema:
   *           type: integer
   *           minimum: 0
   *           maximum: 1439
   *     responses:
   *       200:
   *         description: Daily schedule timeline and next actionable habit
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('day')
  day(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.dayOp, 'none')
  }

  /**
   * @openapi
   * /daily-planner/quick-note/promote:
   *   post:
   *     tags: [Daily Planner]
   *     summary: Promote the active Quick Note scratchpad into a permanent Note or Journal entry
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [target]
   *             properties:
   *               target:
   *                 type: string
   *                 enum: [note, journal]
   *               title:
   *                 type: string
   *               notebookId:
   *                 type: string
   *                 format: uuid
   *               entryDate:
   *                 type: string
   *               clearAfter:
   *                 type: boolean
   *                 default: false
   *     responses:
   *       201:
   *         description: Created note or journal entry metadata
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('quick-note/promote')
  promote(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.promoteOp, 'json')
  }

  /**
   * @openapi
   * /daily-planner/events/{id}/meeting-note:
   *   post:
   *     tags: [Daily Planner]
   *     summary: Create a meeting note linked to a calendar event, optionally seeded from a note template
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               templateId:
   *                 type: string
   *                 format: uuid
   *               notebookId:
   *                 type: string
   *                 format: uuid
   *               title:
   *                 type: string
   *     responses:
   *       201:
   *         description: Newly created and linked meeting note
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('events/:id/meeting-note')
  meetingNote(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.meetingNoteOp, 'json')
  }

  private async getDay(context: ControllerContext<DayQuery>): Promise<ControllerResult<DayPlanOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const date = context.input.date ?? toIsoDate(now)
    const dow = dayOfWeekKey(date)
    const week = isoWeekKey(date)
    const nowMinutes = context.input.nowMinutes ?? currentUtcMinutes(now)
    const eventRows = await context.db.query<Row>(
      'SELECT id, connection_id, title, start_at, end_at, is_all_day, video_provider, video_join_url, meeting_note_id, is_encrypted FROM calendar_events WHERE owner_id = ? AND event_date = ? ORDER BY is_all_day DESC, start_at ASC',
      [ownerId, date]
    )
    const events: DayEventItem[] = eventRows.rows.map((row) => ({
      id: readText(row.id),
      connectionId: readText(row.connection_id),
      title: readText(row.title),
      startAt: readNumber(row.start_at),
      endAt: readNumber(row.end_at),
      isAllDay: readFlag(row.is_all_day),
      videoProvider: readNullableText(row.video_provider),
      videoJoinUrl: readNullableText(row.video_join_url),
      meetingNoteId: readNullableText(row.meeting_note_id),
      isEncrypted: readFlag(row.is_encrypted)
    }))
    const blockRows = await context.db.query<Row>(
      'SELECT id, item_type, item_id, title, start_minute, duration_minutes, color, status, is_encrypted FROM time_blocks WHERE owner_id = ? AND block_date = ? ORDER BY start_minute ASC, created_at ASC',
      [ownerId, date]
    )
    const timeBlocks: DayTimeBlockItem[] = blockRows.rows.map((row) => ({
      id: readText(row.id),
      itemType: readText(row.item_type),
      itemId: readNullableText(row.item_id),
      title: readNullableText(row.title),
      startMinute: readNumber(row.start_minute),
      durationMinutes: readNumber(row.duration_minutes),
      color: readText(row.color),
      status: readText(row.status),
      isEncrypted: readFlag(row.is_encrypted)
    }))
    const habitRows = await context.db.query<Row>(
      'SELECT id, name, color, period, tracking_mode, target_count, polarity, days_of_week, scheduled_time, time_needed_minutes, sort_order, is_encrypted FROM habits WHERE owner_id = ? AND is_archived = ? ORDER BY sort_order ASC, created_at ASC',
      [ownerId, false]
    )
    const dayLogRows = await context.db.query<Row>(
      'SELECT habit_id, count, status FROM habit_logs WHERE owner_id = ? AND log_date = ?',
      [ownerId, date]
    )
    const weekLogRows = await context.db.query<Row>(
      'SELECT habit_id, count, status FROM habit_logs WHERE owner_id = ? AND week_key = ?',
      [ownerId, week]
    )
    const dayLogs = new Map<string, { count: number; status: string }>()
    for (const row of dayLogRows.rows) dayLogs.set(readText(row.habit_id), { count: readNumber(row.count), status: readText(row.status) })
    const weekCounts = new Map<string, number>()
    for (const row of weekLogRows.rows) {
      if (readText(row.status) === 'skipped') continue
      const hid = readText(row.habit_id)
      weekCounts.set(hid, (weekCounts.get(hid) ?? 0) + readNumber(row.count))
    }
    const candidates: Array<{ item: NextHabitItem; bucket: number; minute: number; sortOrder: number }> = []
    for (const row of habitRows.rows) {
      if (readText(row.polarity) === 'bad') continue
      const id = readText(row.id)
      const period = readText(row.period)
      const days = readText(row.days_of_week).toLowerCase().split(',').map((d) => d.trim())
      if (period === 'day' && !days.includes(dow)) continue
      const targetCount = readNumber(row.target_count)
      const todayLog = dayLogs.get(id)
      if (todayLog?.status === 'skipped') continue
      const loggedCount = period === 'week' ? (weekCounts.get(id) ?? 0) : (todayLog?.count ?? 0)
      if (loggedCount >= targetCount) continue
      const scheduledTime = readNullableText(row.scheduled_time)
      const minute = parseClockMinutes(scheduledTime)
      const isOverdueWindow = minute !== null && minute <= nowMinutes
      const bucket = minute === null ? 1 : isOverdueWindow ? 0 : 2
      candidates.push({
        item: {
          id,
          name: readText(row.name),
          color: readText(row.color),
          period,
          trackingMode: readText(row.tracking_mode),
          targetCount,
          loggedCount,
          scheduledTime,
          timeNeededMinutes: readNullableNumber(row.time_needed_minutes),
          isOverdueWindow,
          isEncrypted: readFlag(row.is_encrypted)
        },
        bucket,
        minute: minute ?? 9999,
        sortOrder: readNumber(row.sort_order)
      })
    }
    candidates.sort((a, b) => a.bucket - b.bucket || a.minute - b.minute || a.sortOrder - b.sortOrder)
    return controllerOk({
      date,
      dayOfWeek: dow,
      events,
      timeBlocks,
      nextHabit: candidates[0]?.item ?? null,
      pendingHabitsCount: candidates.length
    })
  }

  private async promoteQuickNote(context: ControllerContext<PromoteQuickNoteInput>): Promise<ControllerResult<PromoteQuickNoteOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const qnRes = await context.db.query<Row>(
      'SELECT id, content, revision, is_encrypted, encryption_nonce FROM quick_notes WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 1',
      [ownerId]
    )
    const qn = qnRes.rows[0]
    if (!qn) return controllerFail('NOT_FOUND', 'No active quick note found', 404)
    const content = readText(qn.content)
    if (content.trim() === '') return controllerFail('VALIDATION_FAILED', 'Quick note is empty', 400)
    const isEncrypted = readFlag(qn.is_encrypted)
    const nonce = readNullableText(qn.encryption_nonce)
    const now = this.clock.now()
    const createdId = newId()
    const quickNoteId = readText(qn.id)
    const words = isEncrypted ? 0 : countWords(content)
    if (context.input.target === 'note') {
      const title = context.input.title?.trim() || `Quick Note (${toIsoDate(now)})`
      await context.db.query(
        'INSERT INTO notes (id, owner_id, notebook_id, title, content, tags_json, is_pinned, is_template, is_archived, calendar_event_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [createdId, ownerId, context.input.notebookId ?? null, title, content, '[]', false, false, false, null, 'quick_note', quickNoteId, words, isEncrypted, nonce, now, now]
      )
    } else {
      const entryDate = context.input.entryDate ?? toIsoDate(now)
      await context.db.query(
        'INSERT INTO journal_entries (id, owner_id, entry_date, year_month, year, title, content, is_happy_memory, happy_memory_excerpt, template_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [createdId, ownerId, entryDate, entryDate.slice(0, 7), entryDate.slice(0, 4), context.input.title ?? null, content, false, null, null, 'quick_note', quickNoteId, words, isEncrypted, nonce, now, now]
      )
    }
    const nextContent = context.input.clearAfter ? '' : content
    await context.db.query(
      'UPDATE quick_notes SET content = ?, last_promoted_target = ?, last_promoted_id = ?, last_promoted_at = ?, revision = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
      [nextContent, context.input.target, createdId, now, readNumber(qn.revision) + 1, now, quickNoteId, ownerId]
    )
    return controllerOk({ target: context.input.target, createdId, quickNoteId, cleared: context.input.clearAfter })
  }

  private async spawnMeetingNote(context: ControllerContext<SpawnMeetingNoteInput>): Promise<ControllerResult<SpawnMeetingNoteOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const evRes = await context.db.query<Row>(
      'SELECT id, title, event_date, is_encrypted, encryption_nonce FROM calendar_events WHERE id = ? AND owner_id = ?',
      [context.input.id, ownerId]
    )
    const ev = evRes.rows[0]
    if (!ev) return controllerFail('NOT_FOUND', 'Calendar event not found', 404)
    let content = ''
    let isEncrypted = readFlag(ev.is_encrypted)
    let nonce = readNullableText(ev.encryption_nonce)
    if (context.input.templateId !== undefined) {
      const tplRes = await context.db.query<Row>(
        'SELECT content, is_encrypted, encryption_nonce FROM notes WHERE id = ? AND owner_id = ? AND is_template = ?',
        [context.input.templateId, ownerId, true]
      )
      const tpl = tplRes.rows[0]
      if (!tpl) return controllerFail('NOT_FOUND', 'Note template not found', 404)
      content = readText(tpl.content)
      isEncrypted = readFlag(tpl.is_encrypted)
      nonce = readNullableText(tpl.encryption_nonce)
    }
    const title = context.input.title?.trim() || `${readText(ev.title)} - ${readText(ev.event_date)}`
    const now = this.clock.now()
    const noteId = newId()
    await context.db.query(
      'INSERT INTO notes (id, owner_id, notebook_id, title, content, tags_json, is_pinned, is_template, is_archived, calendar_event_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [noteId, ownerId, context.input.notebookId ?? null, title, content, '["meeting"]', false, false, false, context.input.id, 'calendar_event', context.input.id, isEncrypted ? 0 : countWords(content), isEncrypted, nonce, now, now]
    )
    await context.db.query('UPDATE calendar_events SET meeting_note_id = ?, updated_at = ? WHERE id = ? AND owner_id = ?', [noteId, now, context.input.id, ownerId])
    return controllerOk({ eventId: context.input.id, noteId, title })
  }
}
