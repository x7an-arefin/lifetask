import type { Context } from 'hono'
import { Controller, Ctx, Get, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { SqlValue } from '../../core/ports/database.js'
import { newId } from '../../shared/ids.js'
import { addDays, countWords, toIsoDate } from '../../shared/lifetask.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import { Clock } from '../../shared/time.js'
import { journalPost } from './journal-insights.post.js'
import { preJournalStats, preMemories, preTodayEntry } from './journal-insights.pre.js'
import type { JournalStatsOutput, JournalStatsQuery, MemoriesOutput, MemoriesQuery, TodayEntryInput, TodayEntryOutput } from './journal-insights.schemas.js'

type Row = Record<string, unknown>

@Controller('journal-insights')
export class JournalInsightsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly statsOp: OperationDefinition<JournalStatsQuery, JournalStatsOutput, JournalStatsOutput> = {
    name: 'journal-insights.stats',
    mode: 'read',
    security: { auth: 'session' },
    pre: preJournalStats,
    controller: (context) => this.getStats(context),
    post: journalPost(200)
  }

  private readonly todayOp: OperationDefinition<TodayEntryInput, TodayEntryOutput, TodayEntryOutput> = {
    name: 'journal-insights.today',
    mode: 'write',
    security: { auth: 'session' },
    pre: preTodayEntry,
    controller: (context) => this.openToday(context),
    post: journalPost(200)
  }

  private readonly memoriesOp: OperationDefinition<MemoriesQuery, MemoriesOutput, MemoriesOutput> = {
    name: 'journal-insights.memories',
    mode: 'read',
    security: { auth: 'session' },
    pre: preMemories,
    controller: (context) => this.getMemories(context),
    post: journalPost(200)
  }

  /**
   * @openapi
   * /journal-insights/stats:
   *   get:
   *     tags: [Journal Insights]
   *     summary: Return lifetime journaling telemetry, streak and month/memory archive indexes
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: referenceDate
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Total entries, total memories, current streak and archive counts
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('stats')
  stats(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.statsOp, 'none')
  }

  /**
   * @openapi
   * /journal-insights/entries/today:
   *   post:
   *     tags: [Journal Insights]
   *     summary: Open today or a backfilled date entry, auto-applying the default journal template and returning synced mood
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               entryDate:
   *                 type: string
   *               applyTemplate:
   *                 type: boolean
   *                 default: true
   *     responses:
   *       200:
   *         description: Existing or newly created daily journal entry with synced daily well-being snapshot
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Post('entries/today')
  today(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.todayOp, 'json')
  }

  /**
   * @openapi
   * /journal-insights/memories:
   *   get:
   *     tags: [Journal Insights]
   *     summary: List Happy Memories filtered optionally by year with synced mood score
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: year
   *         schema:
   *           type: string
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 100
   *           default: 50
   *       - in: query
   *         name: offset
   *         schema:
   *           type: integer
   *           minimum: 0
   *           default: 0
   *     responses:
   *       200:
   *         description: Paginated Happy Memories log
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('memories')
  memories(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.memoriesOp, 'none')
  }

  private async getStats(context: ControllerContext<JournalStatsQuery>): Promise<ControllerResult<JournalStatsOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const refDate = context.input.referenceDate ?? toIsoDate(this.clock.now())
    const rows = await context.db.query<Row>('SELECT entry_date, year_month, year, is_happy_memory FROM journal_entries WHERE owner_id = ?', [ownerId])
    const dates = new Set<string>()
    const monthCounts = new Map<string, number>()
    const memoryYearCounts = new Map<string, number>()
    let totalMemories = 0
    for (const row of rows.rows) {
      const d = readText(row.entry_date)
      const ym = readText(row.year_month)
      const y = readText(row.year)
      dates.add(d)
      monthCounts.set(ym, (monthCounts.get(ym) ?? 0) + 1)
      if (readFlag(row.is_happy_memory)) {
        totalMemories += 1
        memoryYearCounts.set(y, (memoryYearCounts.get(y) ?? 0) + 1)
      }
    }
    let currentStreak = 0
    let cursor = dates.has(refDate) ? refDate : addDays(refDate, -1)
    for (let step = 0; step < 3650; step += 1) {
      if (!dates.has(cursor)) break
      currentStreak += 1
      cursor = addDays(cursor, -1)
    }
    const months = [...monthCounts.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([yearMonth, count]) => ({ yearMonth, count }))
    const memoryYears = [...memoryYearCounts.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([year, count]) => ({ year, count }))
    return controllerOk({
      totalEntries: rows.rows.length,
      totalMemories,
      currentStreak,
      monthsJournaling: monthCounts.size,
      months,
      memoryYears
    })
  }

  private async openToday(context: ControllerContext<TodayEntryInput>): Promise<ControllerResult<TodayEntryOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const entryDate = context.input.entryDate ?? toIsoDate(now)
    const wbRes = await context.db.query<Row>(
      'SELECT mood_score, energy_score, stress_score, emotions_json FROM wellbeing_checkins WHERE owner_id = ? AND checkin_date = ? ORDER BY updated_at DESC LIMIT 1',
      [ownerId, entryDate]
    )
    const wbRow = wbRes.rows[0]
    const wellbeing = wbRow
      ? {
          moodScore: readNullableNumber(wbRow.mood_score),
          energyScore: readNullableNumber(wbRow.energy_score),
          stressScore: readNullableNumber(wbRow.stress_score),
          emotionsJson: readNullableText(wbRow.emotions_json)
        }
      : null
    const existingRes = await context.db.query<Row>(
      'SELECT id, entry_date, year_month, year, title, content, is_happy_memory, template_id, is_encrypted FROM journal_entries WHERE owner_id = ? AND entry_date = ? ORDER BY created_at DESC LIMIT 1',
      [ownerId, entryDate]
    )
    const existing = existingRes.rows[0]
    if (existing) {
      return controllerOk({
        created: false,
        entry: {
          id: readText(existing.id),
          entryDate: readText(existing.entry_date),
          yearMonth: readText(existing.year_month),
          year: readText(existing.year),
          title: readNullableText(existing.title),
          content: readText(existing.content),
          isHappyMemory: readFlag(existing.is_happy_memory),
          templateId: readNullableText(existing.template_id),
          isEncrypted: readFlag(existing.is_encrypted)
        },
        wellbeing
      })
    }
    let content = ''
    let templateId: string | null = null
    let isEncrypted = false
    let nonce: string | null = null
    if (context.input.applyTemplate) {
      const tplRes = await context.db.query<Row>(
        'SELECT id, content, is_encrypted, encryption_nonce FROM journal_templates WHERE owner_id = ? AND is_default = ? ORDER BY updated_at DESC LIMIT 1',
        [ownerId, true]
      )
      const tpl = tplRes.rows[0]
      if (tpl) {
        templateId = readText(tpl.id)
        content = readText(tpl.content)
        isEncrypted = readFlag(tpl.is_encrypted)
        nonce = readNullableText(tpl.encryption_nonce)
      }
    }
    const id = newId()
    const yearMonth = entryDate.slice(0, 7)
    const year = entryDate.slice(0, 4)
    await context.db.query(
      'INSERT INTO journal_entries (id, owner_id, entry_date, year_month, year, title, content, is_happy_memory, happy_memory_excerpt, template_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, ownerId, entryDate, yearMonth, year, null, content, false, null, templateId, 'manual', null, isEncrypted ? 0 : countWords(content), isEncrypted, nonce, now, now]
    )
    return controllerOk({
      created: true,
      entry: { id, entryDate, yearMonth, year, title: null, content, isHappyMemory: false, templateId, isEncrypted },
      wellbeing
    })
  }

  private async getMemories(context: ControllerContext<MemoriesQuery>): Promise<ControllerResult<MemoriesOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const conditions = ['j.owner_id = ?', 'j.is_happy_memory = ?']
    const params: SqlValue[] = [ownerId, true]
    if (context.input.year !== undefined) {
      conditions.push('j.year = ?')
      params.push(context.input.year)
    }
    const where = conditions.join(' AND ')
    const totalRes = await context.db.query<Row>(`SELECT COUNT(*) AS count FROM journal_entries j WHERE ${where}`, params)
    const rows = await context.db.query<Row>(
      `SELECT j.id, j.entry_date, j.year, j.title, j.happy_memory_excerpt, j.content, j.is_encrypted, (SELECT w.mood_score FROM wellbeing_checkins w WHERE w.owner_id = j.owner_id AND w.checkin_date = j.entry_date ORDER BY w.updated_at DESC LIMIT 1) AS mood_score FROM journal_entries j WHERE ${where} ORDER BY j.entry_date DESC, j.created_at DESC LIMIT ? OFFSET ?`,
      [...params, context.input.limit, context.input.offset]
    )
    return controllerOk({
      total: readNumber(totalRes.rows[0]?.count ?? 0),
      items: rows.rows.map((row) => ({
        id: readText(row.id),
        entryDate: readText(row.entry_date),
        year: readText(row.year),
        title: readNullableText(row.title),
        excerpt: readNullableText(row.happy_memory_excerpt) ?? readText(row.content).slice(0, 280),
        moodScore: readNullableNumber(row.mood_score),
        isEncrypted: readFlag(row.is_encrypted)
      })),
      limit: context.input.limit,
      offset: context.input.offset
    })
  }
}
