import type { Context } from 'hono'
import { Controller, Ctx, Get, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { SqlExecutor } from '../../core/ports/database.js'
import { newId } from '../../shared/ids.js'
import { addDays, computeTimeframeRange, dayOfWeekKey, isoWeekKey, parseStringArrayJson, previousIsoWeekKey, toIsoDate } from '../../shared/lifetask.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import { Clock } from '../../shared/time.js'
import { habitPost } from './habit-analytics.post.js'
import { preHabitMatrix, preTrackHabit, preUpsertWellbeing, preWellbeingSummary } from './habit-analytics.pre.js'
import type {
  HabitMatrixGroup,
  HabitMatrixOutput,
  MatrixQuery,
  MetricBenchmark,
  TrackHabitInput,
  TrackHabitOutput,
  UpsertWellbeingInput,
  WellbeingCheckinOutput,
  WellbeingSummaryOutput,
  WellbeingSummaryQuery
} from './habit-analytics.schemas.js'

type Row = Record<string, unknown>

async function recomputeStreaks(
  db: SqlExecutor,
  ownerId: string,
  habitId: string,
  period: string,
  targetCount: number,
  daysOfWeek: string,
  anchorDate: string,
  existingRecord: number
): Promise<{ currentStreak: number; recordStreak: number }> {
  const logsRes = await db.query<Row>(
    'SELECT log_date, week_key, count, status FROM habit_logs WHERE owner_id = ? AND habit_id = ? ORDER BY log_date ASC',
    [ownerId, habitId]
  )
  if (period === 'week') {
    const totals = new Map<string, number>()
    for (const row of logsRes.rows) {
      if (readText(row.status) === 'skipped') continue
      const wk = readText(row.week_key)
      totals.set(wk, (totals.get(wk) ?? 0) + readNumber(row.count))
    }
    const completedWeeks = [...totals.entries()].filter(([, total]) => total >= targetCount).map(([wk]) => wk).sort()
    const completedSet = new Set(completedWeeks)
    let current = 0
    let cursor = isoWeekKey(anchorDate)
    if (!completedSet.has(cursor)) cursor = previousIsoWeekKey(cursor)
    for (let step = 0; step < 520; step += 1) {
      if (!completedSet.has(cursor)) break
      current += 1
      cursor = previousIsoWeekKey(cursor)
    }
    let best = existingRecord
    let run = 0
    let prev: string | null = null
    for (const wk of completedWeeks) {
      run = prev !== null && previousIsoWeekKey(wk) === prev ? run + 1 : 1
      if (run > best) best = run
      prev = wk
    }
    return { currentStreak: current, recordStreak: Math.max(best, current) }
  }

  const activeDays = new Set(daysOfWeek.toLowerCase().split(',').map((d) => d.trim()).filter(Boolean))
  const completed = new Set<string>()
  const skipped = new Set<string>()
  for (const row of logsRes.rows) {
    const date = readText(row.log_date)
    const status = readText(row.status)
    if (status === 'completed') completed.add(date)
    else if (status === 'skipped') skipped.add(date)
  }
  const sortedDates = [...completed].sort()
  let best = existingRecord
  if (sortedDates.length > 0) {
    let run = 0
    let cursor = sortedDates[0] as string
    const last = sortedDates[sortedDates.length - 1] as string
    for (let step = 0; step < 3650 && cursor <= last; step += 1) {
      if (completed.has(cursor)) {
        run += 1
        if (run > best) best = run
      } else if (activeDays.has(dayOfWeekKey(cursor)) && !skipped.has(cursor)) {
        run = 0
      }
      cursor = addDays(cursor, 1)
    }
  }
  let current = 0
  let cursor = anchorDate
  if (!completed.has(cursor)) cursor = addDays(cursor, -1)
  for (let step = 0; step < 3650; step += 1) {
    if (completed.has(cursor)) {
      current += 1
    } else if (activeDays.has(dayOfWeekKey(cursor)) && !skipped.has(cursor)) {
      break
    }
    cursor = addDays(cursor, -1)
  }
  return { currentStreak: current, recordStreak: Math.max(best, current) }
}

function summarizeMetric(current: number[], previous: number[]): MetricBenchmark {
  const avg = (values: number[]): number | null => (values.length === 0 ? null : Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 100) / 100)
  const currentAverage = avg(current)
  const previousAverage = avg(previous)
  let deltaPercent: number | null = null
  if (currentAverage !== null && previousAverage !== null && previousAverage > 0) {
    deltaPercent = Math.round(((currentAverage - previousAverage) / previousAverage) * 100)
  }
  return { currentAverage, previousAverage, deltaPercent, sampleCount: current.length }
}

@Controller('habit-analytics')
export class HabitAnalyticsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly trackOp: OperationDefinition<TrackHabitInput, TrackHabitOutput, TrackHabitOutput> = {
    name: 'habit-analytics.track',
    mode: 'write',
    security: { auth: 'session' },
    pre: preTrackHabit,
    controller: (context) => this.trackHabit(context),
    post: habitPost(200)
  }

  private readonly matrixOp: OperationDefinition<MatrixQuery, HabitMatrixOutput, HabitMatrixOutput> = {
    name: 'habit-analytics.matrix',
    mode: 'read',
    security: { auth: 'session' },
    pre: preHabitMatrix,
    controller: (context) => this.getMatrix(context),
    post: habitPost(200)
  }

  private readonly upsertWellbeingOp: OperationDefinition<UpsertWellbeingInput, WellbeingCheckinOutput, WellbeingCheckinOutput> = {
    name: 'habit-analytics.wellbeing-upsert',
    mode: 'write',
    security: { auth: 'session' },
    pre: preUpsertWellbeing,
    controller: (context) => this.upsertWellbeing(context),
    post: habitPost(200)
  }

  private readonly summaryOp: OperationDefinition<WellbeingSummaryQuery, WellbeingSummaryOutput, WellbeingSummaryOutput> = {
    name: 'habit-analytics.wellbeing-summary',
    mode: 'read',
    security: { auth: 'session' },
    pre: preWellbeingSummary,
    controller: (context) => this.getSummary(context),
    post: habitPost(200)
  }

  /**
   * @openapi
   * /habit-analytics/habits/{id}/track:
   *   post:
   *     tags: [Habit Analytics]
   *     summary: Log, increment, decrement/undo or skip a habit on a date and recalculate streaks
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
   *             required: [logDate]
   *             properties:
   *               logDate:
   *                 type: string
   *               delta:
   *                 type: integer
   *                 default: 1
   *               skip:
   *                 type: boolean
   *                 default: false
   *               note:
   *                 type: string
   *               source:
   *                 type: string
   *                 default: manual
   *     responses:
   *       200:
   *         description: Updated log cell and recalculated current and record streaks
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('habits/:id/track')
  track(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.trackOp, 'json')
  }

  /**
   * @openapi
   * /habit-analytics/matrix:
   *   get:
   *     tags: [Habit Analytics]
   *     summary: Return grouped habits, completion logs and daily well-being snapshots for a date window
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: startDate
   *         required: true
   *         schema:
   *           type: string
   *       - in: query
   *         name: endDate
   *         required: true
   *         schema:
   *           type: string
   *       - in: query
   *         name: today
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Habit matrix grid and synchronized daily well-being row
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('matrix')
  matrix(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.matrixOp, 'none')
  }

  /**
   * @openapi
   * /habit-analytics/wellbeing/upsert:
   *   post:
   *     tags: [Habit Analytics]
   *     summary: Create or update the single daily unified Mood, Energy, Stress and Emotions snapshot
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [checkinDate]
   *             properties:
   *               checkinDate:
   *                 type: string
   *               moodScore:
   *                 type: [integer, 'null']
   *               energyScore:
   *                 type: [integer, 'null']
   *               stressScore:
   *                 type: [integer, 'null']
   *               emotionsJson:
   *                 type: [string, 'null']
   *               note:
   *                 type: [string, 'null']
   *               isEncrypted:
   *                 type: boolean
   *               encryptionNonce:
   *                 type: [string, 'null']
   *     responses:
   *       200:
   *         description: Saved daily well-being snapshot shared with Journal
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Post('wellbeing/upsert')
  upsert(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.upsertWellbeingOp, 'json')
  }

  /**
   * @openapi
   * /habit-analytics/wellbeing/summary:
   *   get:
   *     tags: [Habit Analytics]
   *     summary: Compute Mood, Energy, Stress and Most Common Emotions analytics across all 11 timeframes
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: timeframe
   *         schema:
   *           type: string
   *           enum: [last_7_days, last_30_days, last_90_days, last_365_days, this_week, last_week, this_month, last_month, this_year, last_year, all_time, none]
   *           default: last_7_days
   *       - in: query
   *         name: referenceDate
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Current and previous-period trendlines, deltas and emotion frequency counts
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('wellbeing/summary')
  summary(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.summaryOp, 'none')
  }

  private async trackHabit(context: ControllerContext<TrackHabitInput>): Promise<ControllerResult<TrackHabitOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const habitRes = await context.db.query<Row>(
      'SELECT id, period, tracking_mode, target_count, days_of_week, record_streak FROM habits WHERE id = ? AND owner_id = ?',
      [context.input.id, ownerId]
    )
    const habit = habitRes.rows[0]
    if (!habit) return controllerFail('NOT_FOUND', 'Habit not found', 404)
    const period = readText(habit.period)
    const trackingMode = readText(habit.tracking_mode)
    const targetCount = readNumber(habit.target_count)
    const daysOfWeek = readText(habit.days_of_week)
    const existingRecord = readNumber(habit.record_streak)
    const weekKey = isoWeekKey(context.input.logDate)
    const now = this.clock.now()
    const existingRes = await context.db.query<Row>(
      'SELECT id, count, status FROM habit_logs WHERE owner_id = ? AND habit_id = ? AND log_date = ? ORDER BY created_at DESC LIMIT 1',
      [ownerId, context.input.id, context.input.logDate]
    )
    const existing = existingRes.rows[0]
    let logId: string | null = existing ? readText(existing.id) : null
    let nextCount: number
    let nextStatus: string | null
    let message = 'Activity tracked. Keep it up!'
    if (context.input.skip) {
      nextCount = 0
      nextStatus = 'skipped'
      message = 'Habit skipped for today.'
      if (logId === null) {
        logId = newId()
        await context.db.query(
          'INSERT INTO habit_logs (id, owner_id, habit_id, log_date, week_key, count, status, note, source, logged_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [logId, ownerId, context.input.id, context.input.logDate, weekKey, 0, 'skipped', context.input.note ?? null, context.input.source, now, now, now]
        )
      } else {
        await context.db.query(
          'UPDATE habit_logs SET count = ?, status = ?, note = COALESCE(?, note), source = ?, logged_at = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
          [0, 'skipped', context.input.note ?? null, context.input.source, now, now, logId, ownerId]
        )
      }
      await context.db.query(
        'UPDATE time_blocks SET status = ?, updated_at = ? WHERE owner_id = ? AND item_type = ? AND item_id = ? AND block_date = ? AND status = ?',
        ['skipped', now, ownerId, 'habit', context.input.id, context.input.logDate, 'scheduled']
      )
    } else {
      const prevCount = existing && readText(existing.status) !== 'skipped' ? readNumber(existing.count) : 0
      const rawNext = prevCount + context.input.delta
      nextCount = trackingMode === 'once' ? Math.min(1, Math.max(0, rawNext)) : Math.max(0, rawNext)
      if (nextCount === 0) {
        if (logId !== null) {
          await context.db.query('DELETE FROM habit_logs WHERE id = ? AND owner_id = ?', [logId, ownerId])
          logId = null
        }
        nextStatus = null
        message = 'Habit entry removed.'
      } else {
        const threshold = period === 'day' ? targetCount : 1
        nextStatus = nextCount >= threshold ? 'completed' : 'partial'
        if (logId === null) {
          logId = newId()
          await context.db.query(
            'INSERT INTO habit_logs (id, owner_id, habit_id, log_date, week_key, count, status, note, source, logged_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [logId, ownerId, context.input.id, context.input.logDate, weekKey, nextCount, nextStatus, context.input.note ?? null, context.input.source, now, now, now]
          )
        } else {
          await context.db.query(
            'UPDATE habit_logs SET count = ?, status = ?, note = COALESCE(?, note), source = ?, logged_at = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
            [nextCount, nextStatus, context.input.note ?? null, context.input.source, now, now, logId, ownerId]
          )
        }
        if (nextStatus === 'completed') {
          await context.db.query(
            'UPDATE time_blocks SET status = ?, updated_at = ? WHERE owner_id = ? AND item_type = ? AND item_id = ? AND block_date = ? AND status = ?',
            ['completed', now, ownerId, 'habit', context.input.id, context.input.logDate, 'scheduled']
          )
        }
      }
    }
    const today = toIsoDate(now)
    const anchor = context.input.logDate > today ? context.input.logDate : today
    const { currentStreak, recordStreak } = await recomputeStreaks(context.db, ownerId, context.input.id, period, targetCount, daysOfWeek, anchor, existingRecord)
    await context.db.query('UPDATE habits SET current_streak = ?, record_streak = ?, updated_at = ? WHERE id = ? AND owner_id = ?', [currentStreak, recordStreak, now, context.input.id, ownerId])
    return controllerOk({
      habitId: context.input.id,
      logId,
      logDate: context.input.logDate,
      weekKey,
      count: nextCount,
      status: nextStatus,
      currentStreak,
      recordStreak,
      message
    })
  }

  private async getMatrix(context: ControllerContext<MatrixQuery>): Promise<ControllerResult<HabitMatrixOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const today = context.input.today ?? toIsoDate(this.clock.now())
    const todayDow = dayOfWeekKey(today)
    const todayWeek = isoWeekKey(today)
    const groupRows = await context.db.query<Row>('SELECT id, name, color, is_collapsed FROM habit_groups WHERE owner_id = ? ORDER BY sort_order ASC, created_at ASC', [ownerId])
    const habitRows = await context.db.query<Row>(
      'SELECT id, updated_at, group_id, name, description, time_needed_minutes, color, period, tracking_mode, target_count, polarity, days_of_week, scheduled_time, current_streak, record_streak, is_encrypted FROM habits WHERE owner_id = ? AND is_archived = ? ORDER BY sort_order ASC, created_at ASC',
      [ownerId, false]
    )
    const logRows = await context.db.query<Row>(
      'SELECT id, habit_id, log_date, week_key, count, status FROM habit_logs WHERE owner_id = ? AND log_date >= ? AND log_date <= ? ORDER BY log_date ASC',
      [ownerId, context.input.startDate, context.input.endDate]
    )
    const todayLogRows = await context.db.query<Row>('SELECT habit_id, count, status FROM habit_logs WHERE owner_id = ? AND log_date = ?', [ownerId, today])
    const weekLogRows = await context.db.query<Row>('SELECT habit_id, count, status FROM habit_logs WHERE owner_id = ? AND week_key = ?', [ownerId, todayWeek])
    const wbRows = await context.db.query<Row>(
      'SELECT id, checkin_date, mood_score, energy_score, stress_score, emotions_json FROM wellbeing_checkins WHERE owner_id = ? AND checkin_date >= ? AND checkin_date <= ? ORDER BY checkin_date ASC',
      [ownerId, context.input.startDate, context.input.endDate]
    )
    const logsByHabit = new Map<string, Array<{ id: string; logDate: string; weekKey: string; count: number; status: string }>>()
    for (const row of logRows.rows) {
      const hid = readText(row.habit_id)
      const list = logsByHabit.get(hid) ?? []
      list.push({ id: readText(row.id), logDate: readText(row.log_date), weekKey: readText(row.week_key), count: readNumber(row.count), status: readText(row.status) })
      logsByHabit.set(hid, list)
    }
    const todayMap = new Map<string, { count: number; status: string }>()
    for (const row of todayLogRows.rows) todayMap.set(readText(row.habit_id), { count: readNumber(row.count), status: readText(row.status) })
    const weekTotals = new Map<string, number>()
    for (const row of weekLogRows.rows) {
      if (readText(row.status) === 'skipped') continue
      const hid = readText(row.habit_id)
      weekTotals.set(hid, (weekTotals.get(hid) ?? 0) + readNumber(row.count))
    }
    const groupMap = new Map<string, HabitMatrixGroup>()
    for (const row of groupRows.rows) {
      const gid = readText(row.id)
      groupMap.set(gid, { groupId: gid, name: readText(row.name), color: readNullableText(row.color), isCollapsed: readFlag(row.is_collapsed), habits: [] })
    }
    const otherGroup: HabitMatrixGroup = { groupId: null, name: 'OTHER', color: null, isCollapsed: false, habits: [] }
    let pendingTodayCount = 0
    for (const row of habitRows.rows) {
      const hid = readText(row.id)
      const period = readText(row.period)
      const targetCount = readNumber(row.target_count)
      const polarity = readText(row.polarity)
      const daysOfWeek = readText(row.days_of_week)
      const item = {
        id: hid,
        updatedAt: readNumber(row.updated_at),
        description: readNullableText(row.description) ?? '',
        timeNeededMinutes: readNullableNumber(row.time_needed_minutes),
        name: readText(row.name),
        color: readText(row.color),
        period,
        trackingMode: readText(row.tracking_mode),
        targetCount,
        polarity,
        daysOfWeek,
        scheduledTime: readNullableText(row.scheduled_time),
        currentStreak: readNumber(row.current_streak),
        recordStreak: readNumber(row.record_streak),
        isEncrypted: readFlag(row.is_encrypted),
        logs: logsByHabit.get(hid) ?? []
      }
      if (polarity === 'positive') {
        const days = daysOfWeek.toLowerCase().split(',').map((d) => d.trim())
        const todayLog = todayMap.get(hid)
        const skippedToday = todayLog?.status === 'skipped'
        if (!skippedToday && (period === 'week' || days.includes(todayDow))) {
          const done = period === 'week' ? (weekTotals.get(hid) ?? 0) >= targetCount : (todayLog?.count ?? 0) >= targetCount
          if (!done) pendingTodayCount += 1
        }
      }
      const gid = readNullableText(row.group_id)
      const target = gid !== null ? (groupMap.get(gid) ?? otherGroup) : otherGroup
      target.habits.push(item)
    }
    const groups = [...groupMap.values()]
    if (otherGroup.habits.length > 0) groups.push(otherGroup)
    return controllerOk({
      startDate: context.input.startDate,
      endDate: context.input.endDate,
      today,
      pendingTodayCount,
      groups,
      wellbeing: wbRows.rows.map((row) => ({
        id: readText(row.id),
        checkinDate: readText(row.checkin_date),
        moodScore: readNullableNumber(row.mood_score),
        energyScore: readNullableNumber(row.energy_score),
        stressScore: readNullableNumber(row.stress_score),
        emotionsJson: readNullableText(row.emotions_json)
      }))
    })
  }

  private async upsertWellbeing(context: ControllerContext<UpsertWellbeingInput>): Promise<ControllerResult<WellbeingCheckinOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const existingRes = await context.db.query<Row>(
      'SELECT id, mood_score, energy_score, stress_score, emotions_json, note, is_encrypted, encryption_nonce FROM wellbeing_checkins WHERE owner_id = ? AND checkin_date = ? ORDER BY updated_at DESC LIMIT 1',
      [ownerId, context.input.checkinDate]
    )
    const existing = existingRes.rows[0]
    if (!existing) {
      const id = newId()
      const moodScore = context.input.moodScore ?? null
      const energyScore = context.input.energyScore ?? null
      const stressScore = context.input.stressScore ?? null
      const emotionsJson = context.input.emotionsJson ?? null
      const note = context.input.note ?? null
      await context.db.query(
        'INSERT INTO wellbeing_checkins (id, owner_id, checkin_date, mood_score, energy_score, stress_score, emotions_json, note, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, ownerId, context.input.checkinDate, moodScore, energyScore, stressScore, emotionsJson, note, context.input.isEncrypted, context.input.encryptionNonce ?? null, now, now]
      )
      return controllerOk({ id, checkinDate: context.input.checkinDate, moodScore, energyScore, stressScore, emotionsJson, note, isEncrypted: context.input.isEncrypted, created: true })
    }
    const id = readText(existing.id)
    const moodScore = context.input.moodScore === undefined ? readNullableNumber(existing.mood_score) : context.input.moodScore
    const energyScore = context.input.energyScore === undefined ? readNullableNumber(existing.energy_score) : context.input.energyScore
    const stressScore = context.input.stressScore === undefined ? readNullableNumber(existing.stress_score) : context.input.stressScore
    const emotionsJson = context.input.emotionsJson === undefined ? readNullableText(existing.emotions_json) : context.input.emotionsJson
    const note = context.input.note === undefined ? readNullableText(existing.note) : context.input.note
    const nonce = context.input.encryptionNonce === undefined ? readNullableText(existing.encryption_nonce) : context.input.encryptionNonce
    await context.db.query(
      'UPDATE wellbeing_checkins SET mood_score = ?, energy_score = ?, stress_score = ?, emotions_json = ?, note = ?, is_encrypted = ?, encryption_nonce = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
      [moodScore, energyScore, stressScore, emotionsJson, note, context.input.isEncrypted, nonce, now, id, ownerId]
    )
    return controllerOk({ id, checkinDate: context.input.checkinDate, moodScore, energyScore, stressScore, emotionsJson, note, isEncrypted: context.input.isEncrypted, created: false })
  }

  private async getSummary(context: ControllerContext<WellbeingSummaryQuery>): Promise<ControllerResult<WellbeingSummaryOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const referenceDate = context.input.referenceDate ?? toIsoDate(this.clock.now())
    const range = computeTimeframeRange(context.input.timeframe, referenceDate)
    if (context.input.timeframe === 'none') {
      const empty: MetricBenchmark = { currentAverage: null, previousAverage: null, deltaPercent: null, sampleCount: 0 }
      return controllerOk({
        timeframe: 'none',
        hidden: true,
        ...range,
        mood: empty,
        energy: empty,
        stress: empty,
        currentSeries: [],
        previousSeries: [],
        mostCommonEmotions: []
      })
    }
    const rowsRes = await context.db.query<Row>(
      'SELECT checkin_date, mood_score, energy_score, stress_score, emotions_json, is_encrypted FROM wellbeing_checkins WHERE owner_id = ? ORDER BY checkin_date ASC',
      [ownerId]
    )
    const currentMood: number[] = []
    const currentEnergy: number[] = []
    const currentStress: number[] = []
    const previousMood: number[] = []
    const previousEnergy: number[] = []
    const previousStress: number[] = []
    const currentSeries: Array<{ date: string; mood: number | null; energy: number | null; stress: number | null }> = []
    const previousSeries: Array<{ date: string; mood: number | null; energy: number | null; stress: number | null }> = []
    const emotionCounts = new Map<string, number>()
    for (const row of rowsRes.rows) {
      const date = readText(row.checkin_date)
      const mood = readNullableNumber(row.mood_score)
      const energy = readNullableNumber(row.energy_score)
      const stress = readNullableNumber(row.stress_score)
      const inCurrent = (range.currentStart === null || date >= range.currentStart) && date <= range.currentEnd
      const inPrevious = range.previousStart !== null && range.previousEnd !== null && date >= range.previousStart && date <= range.previousEnd
      if (inCurrent) {
        currentSeries.push({ date, mood, energy, stress })
        if (mood !== null) currentMood.push(mood)
        if (energy !== null) currentEnergy.push(energy)
        if (stress !== null) currentStress.push(stress)
        if (!readFlag(row.is_encrypted)) {
          for (const slug of parseStringArrayJson(readNullableText(row.emotions_json))) {
            emotionCounts.set(slug, (emotionCounts.get(slug) ?? 0) + 1)
          }
        }
      } else if (inPrevious) {
        previousSeries.push({ date, mood, energy, stress })
        if (mood !== null) previousMood.push(mood)
        if (energy !== null) previousEnergy.push(energy)
        if (stress !== null) previousStress.push(stress)
      }
    }
    const mostCommonEmotions = [...emotionCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12)
      .map(([slug, count]) => ({ slug, count }))
    return controllerOk({
      timeframe: context.input.timeframe,
      hidden: false,
      ...range,
      mood: summarizeMetric(currentMood, previousMood),
      energy: summarizeMetric(currentEnergy, previousEnergy),
      stress: summarizeMetric(currentStress, previousStress),
      currentSeries,
      previousSeries,
      mostCommonEmotions
    })
  }
}
