import type { Context } from 'hono'
import { Controller, Ctx, Get, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { SqlValue } from '../../core/ports/database.js'
import { newId } from '../../shared/ids.js'
import { dayOfWeekKey, escapeLikePattern, isoWeekKey, toIsoDate } from '../../shared/lifetask.js'
import { readFlag, readNullableText, readNumber, readText } from '../../shared/rows.js'
import { Clock } from '../../shared/time.js'
import { syncPost } from './workspace-sync.post.js'
import { preEmpty, preGlobalSearch, preOverview, preSyncPull, preSyncPush, preVaultReset } from './workspace-sync.pre.js'
import type {
  EmptyInput,
  ExportArchiveOutput,
  GlobalSearchOutput,
  GlobalSearchQuery,
  OverviewOutput,
  OverviewQuery,
  SyncPullOutput,
  SyncPullQuery,
  SyncPushInput,
  SyncPushOutput,
  VaultResetInput,
  VaultResetOutput
} from './workspace-sync.schemas.js'

type Row = Record<string, unknown>

const exportTables: ReadonlyArray<{ table: string; redact: readonly string[] }> = [
  { table: 'areas', redact: [] },
  { table: 'goals', redact: [] },
  { table: 'tasks', redact: [] },
  { table: 'task_subtasks', redact: [] },
  { table: 'focus_sessions', redact: [] },
  { table: 'calendar_connections', redact: [] },
  { table: 'calendar_events', redact: [] },
  { table: 'time_blocks', redact: [] },
  { table: 'quick_notes', redact: [] },
  { table: 'habit_groups', redact: [] },
  { table: 'habits', redact: [] },
  { table: 'habit_logs', redact: [] },
  { table: 'wellbeing_checkins', redact: [] },
  { table: 'notebooks', redact: ['pin_hash'] },
  { table: 'notes', redact: [] },
  { table: 'public_notes', redact: [] },
  { table: 'journal_templates', redact: [] },
  { table: 'journal_entries', redact: [] },
  { table: 'contacts', redact: [] },
  { table: 'contact_memories', redact: [] },
  { table: 'access_tokens', redact: ['token_hash'] },
  { table: 'user_preferences', redact: ['journal_pin_hash', 'contacts_pin_hash'] },
  { table: 'user_vaults', redact: ['encrypted_private_key', 'encrypted_private_key_nonce'] },
  { table: 'sync_devices', redact: [] }
]

const resetTables: readonly string[] = [
  'task_subtasks',
  'focus_sessions',
  'time_blocks',
  'tasks',
  'goals',
  'areas',
  'calendar_events',
  'calendar_connections',
  'quick_notes',
  'habit_logs',
  'habits',
  'habit_groups',
  'wellbeing_checkins',
  'public_notes',
  'notes',
  'notebooks',
  'journal_entries',
  'journal_templates',
  'contact_memories',
  'contacts',
  'sync_changes',
  'user_vaults'
]

function sanitizeRow(row: Row, redact: readonly string[]): Record<string, unknown> {
  if (redact.length === 0) return { ...row }
  const blocked = new Set(redact)
  return Object.fromEntries(Object.entries(row).filter(([key]) => !blocked.has(key)))
}

@Controller('workspace-sync')
export class WorkspaceSyncController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly overviewOp: OperationDefinition<OverviewQuery, OverviewOutput, OverviewOutput> = {
    name: 'workspace-sync.overview',
    mode: 'read',
    security: { auth: 'session' },
    pre: preOverview,
    controller: (context) => this.getOverview(context),
    post: syncPost(200)
  }

  private readonly searchOp: OperationDefinition<GlobalSearchQuery, GlobalSearchOutput, GlobalSearchOutput> = {
    name: 'workspace-sync.search',
    mode: 'read',
    security: { auth: 'session' },
    pre: preGlobalSearch,
    controller: (context) => this.globalSearch(context),
    post: syncPost(200)
  }

  private readonly pushOp: OperationDefinition<SyncPushInput, SyncPushOutput, SyncPushOutput> = {
    name: 'workspace-sync.push',
    mode: 'write',
    security: { auth: 'session' },
    pre: preSyncPush,
    controller: (context) => this.push(context),
    post: syncPost(201)
  }

  private readonly pullOp: OperationDefinition<SyncPullQuery, SyncPullOutput, SyncPullOutput> = {
    name: 'workspace-sync.pull',
    mode: 'read',
    security: { auth: 'session' },
    pre: preSyncPull,
    controller: (context) => this.pull(context),
    post: syncPost(200)
  }

  private readonly exportOp: OperationDefinition<EmptyInput, ExportArchiveOutput, ExportArchiveOutput> = {
    name: 'workspace-sync.export',
    mode: 'read',
    security: { auth: 'session' },
    pre: preEmpty,
    controller: (context) => this.exportArchive(context),
    post: syncPost(200)
  }

  private readonly resetOp: OperationDefinition<VaultResetInput, VaultResetOutput, VaultResetOutput> = {
    name: 'workspace-sync.vault-reset',
    mode: 'write',
    security: { auth: 'session' },
    pre: preVaultReset,
    controller: (context) => this.resetVault(context),
    post: syncPost(200)
  }

  /**
   * @openapi
   * /workspace-sync/overview:
   *   get:
   *     tags: [Workspace Sync]
   *     summary: Return top-bar badge counts, vault status and active cloud-synced focus timer
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: today
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Top navigation counters and active timer
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('overview')
  overview(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.overviewOp, 'none')
  }

  /**
   * @openapi
   * /workspace-sync/search:
   *   get:
   *     tags: [Workspace Sync]
   *     summary: Cross-module global search across tasks, goals, notes, journal entries, habits and contacts
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: q
   *         required: true
   *         schema:
   *           type: string
   *       - in: query
   *         name: limitPerModule
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 50
   *           default: 10
   *     responses:
   *       200:
   *         description: Grouped search matches scoped to the caller
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('search')
  search(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.searchOp, 'none')
  }

  /**
   * @openapi
   * /workspace-sync/push:
   *   post:
   *     tags: [Workspace Sync]
   *     summary: Append opaque encrypted CRDT or delta changes with monotonic per-user version numbers
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [deviceKey, changes]
   *             properties:
   *               deviceKey:
   *                 type: string
   *               changes:
   *                 type: array
   *                 items:
   *                   type: object
   *                   required: [entityType, entityId, operation, encryptedDelta, encryptionNonce]
   *                   properties:
   *                     entityType:
   *                       type: string
   *                     entityId:
   *                       type: string
   *                     operation:
   *                       type: string
   *                       enum: [upsert, delete]
   *                     encryptedDelta:
   *                       type: string
   *                     encryptionNonce:
   *                       type: string
   *     responses:
   *       201:
   *         description: Assigned monotonic sync versions
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Post('push')
  pushChanges(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.pushOp, 'json')
  }

  /**
   * @openapi
   * /workspace-sync/pull:
   *   get:
   *     tags: [Workspace Sync]
   *     summary: Pull encrypted sync deltas newer than the supplied version cursor
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: sinceVersion
   *         schema:
   *           type: integer
   *           minimum: 0
   *           default: 0
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 500
   *           default: 100
   *       - in: query
   *         name: excludeDeviceKey
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Ordered encrypted sync deltas and latest cursor
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('pull')
  pullChanges(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.pullOp, 'none')
  }

  /**
   * @openapi
   * /workspace-sync/export:
   *   get:
   *     tags: [Workspace Sync]
   *     summary: Export a complete user-scoped JSON backup archive with sensitive hashes redacted
   *     security:
   *       - sessionCookie: []
   *     responses:
   *       200:
   *         description: Complete JSON backup archive and row counts
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('export')
  exportData(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.exportOp, 'none')
  }

  /**
   * @openapi
   * /workspace-sync/vault/reset:
   *   post:
   *     tags: [Workspace Sync]
   *     summary: Permanently wipe unreadable encrypted domain records and reset the user vault
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [confirm]
   *             properties:
   *               confirm:
   *                 type: string
   *                 enum: [WIPE_ENCRYPTED_VAULT]
   *     responses:
   *       200:
   *         description: Deleted row counts per table
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Post('vault/reset')
  reset(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.resetOp, 'json')
  }

  private async getOverview(context: ControllerContext<OverviewQuery>): Promise<ControllerResult<OverviewOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const today = context.input.today ?? toIsoDate(now)
    const dow = dayOfWeekKey(today)
    const week = isoWeekKey(today)
    const habitsRes = await context.db.query<Row>(
      'SELECT id, period, target_count, polarity, days_of_week FROM habits WHERE owner_id = ? AND is_archived = ?',
      [ownerId, false]
    )
    const todayLogs = await context.db.query<Row>('SELECT habit_id, count, status FROM habit_logs WHERE owner_id = ? AND log_date = ?', [ownerId, today])
    const weekLogs = await context.db.query<Row>('SELECT habit_id, count, status FROM habit_logs WHERE owner_id = ? AND week_key = ?', [ownerId, week])
    const todayMap = new Map<string, { count: number; status: string }>()
    for (const row of todayLogs.rows) todayMap.set(readText(row.habit_id), { count: readNumber(row.count), status: readText(row.status) })
    const weekTotals = new Map<string, number>()
    for (const row of weekLogs.rows) {
      if (readText(row.status) === 'skipped') continue
      const hid = readText(row.habit_id)
      weekTotals.set(hid, (weekTotals.get(hid) ?? 0) + readNumber(row.count))
    }
    let pendingHabitsCount = 0
    for (const row of habitsRes.rows) {
      if (readText(row.polarity) !== 'positive') continue
      const hid = readText(row.id)
      const period = readText(row.period)
      const days = readText(row.days_of_week).toLowerCase().split(',').map((d) => d.trim())
      if (period === 'day' && !days.includes(dow)) continue
      const todayLog = todayMap.get(hid)
      if (todayLog?.status === 'skipped') continue
      const done = period === 'week' ? (weekTotals.get(hid) ?? 0) >= readNumber(row.target_count) : (todayLog?.count ?? 0) >= readNumber(row.target_count)
      if (!done) pendingHabitsCount += 1
    }
    const overdueRes = await context.db.query<Row>(
      'SELECT COUNT(*) AS count FROM contacts WHERE owner_id = ? AND is_archived = ? AND next_reconnect_at IS NOT NULL AND next_reconnect_at <= ?',
      [ownerId, false, now]
    )
    const dueRes = await context.db.query<Row>(
      'SELECT COUNT(*) AS count FROM tasks WHERE owner_id = ? AND is_completed = ? AND (just_came_up = ? OR (scheduled_date IS NOT NULL AND scheduled_date <= ? AND status = ?))',
      [ownerId, false, true, today, 'later']
    )
    const vaultRes = await context.db.query<Row>('SELECT id FROM user_vaults WHERE owner_id = ? LIMIT 1', [ownerId])
    const focusRes = await context.db.query<Row>(
      'SELECT id, task_id, ends_at, duration_minutes FROM focus_sessions WHERE owner_id = ? AND status = ? ORDER BY started_at DESC LIMIT 1',
      [ownerId, 'running']
    )
    const focus = focusRes.rows[0]
    return controllerOk({
      today,
      pendingHabitsCount,
      overdueRelationshipsCount: readNumber(overdueRes.rows[0]?.count ?? 0),
      justCameUpTasksCount: readNumber(dueRes.rows[0]?.count ?? 0),
      vaultConfigured: vaultRes.rows.length > 0,
      activeFocusSession: focus
        ? { id: readText(focus.id), taskId: readText(focus.task_id), endsAt: readNumber(focus.ends_at), durationMinutes: readNumber(focus.duration_minutes) }
        : null
    })
  }

  private async globalSearch(context: ControllerContext<GlobalSearchQuery>): Promise<ControllerResult<GlobalSearchOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const pattern = escapeLikePattern(context.input.q)
    const lim = context.input.limitPerModule
    const [tasks, goals, notes, journal, habits, contacts] = await Promise.all([
      context.db.query<Row>("SELECT id, area_id, title, status, is_completed FROM tasks WHERE owner_id = ? AND is_encrypted = ? AND (LOWER(title) LIKE ? ESCAPE '!' OR LOWER(COALESCE(description, '')) LIKE ? ESCAPE '!') ORDER BY updated_at DESC LIMIT ?", [ownerId, false, pattern, pattern, lim]),
      context.db.query<Row>("SELECT id, area_id, title, status FROM goals WHERE owner_id = ? AND is_encrypted = ? AND (LOWER(title) LIKE ? ESCAPE '!' OR LOWER(COALESCE(description, '')) LIKE ? ESCAPE '!') ORDER BY updated_at DESC LIMIT ?", [ownerId, false, pattern, pattern, lim]),
      context.db.query<Row>("SELECT id, notebook_id, title, is_template FROM notes WHERE owner_id = ? AND is_encrypted = ? AND (LOWER(title) LIKE ? ESCAPE '!' OR LOWER(content) LIKE ? ESCAPE '!' OR LOWER(COALESCE(tags_json, '')) LIKE ? ESCAPE '!') ORDER BY updated_at DESC LIMIT ?", [ownerId, false, pattern, pattern, pattern, lim]),
      context.db.query<Row>("SELECT id, entry_date, title, is_happy_memory FROM journal_entries WHERE owner_id = ? AND is_encrypted = ? AND (LOWER(COALESCE(title, '')) LIKE ? ESCAPE '!' OR LOWER(content) LIKE ? ESCAPE '!') ORDER BY entry_date DESC LIMIT ?", [ownerId, false, pattern, pattern, lim]),
      context.db.query<Row>("SELECT id, name, color, period FROM habits WHERE owner_id = ? AND is_encrypted = ? AND (LOWER(name) LIKE ? ESCAPE '!' OR LOWER(COALESCE(description, '')) LIKE ? ESCAPE '!') ORDER BY updated_at DESC LIMIT ?", [ownerId, false, pattern, pattern, lim]),
      context.db.query<Row>("SELECT id, first_name, last_name, category FROM contacts WHERE owner_id = ? AND is_encrypted = ? AND (LOWER(first_name) LIKE ? ESCAPE '!' OR LOWER(COALESCE(last_name, '')) LIKE ? ESCAPE '!' OR LOWER(COALESCE(nickname, '')) LIKE ? ESCAPE '!') ORDER BY updated_at DESC LIMIT ?", [ownerId, false, pattern, pattern, pattern, lim])
    ])
    return controllerOk({
      query: context.input.q,
      tasks: tasks.rows.map((r) => ({ id: readText(r.id), areaId: readText(r.area_id), title: readText(r.title), status: readText(r.status), isCompleted: readFlag(r.is_completed) })),
      goals: goals.rows.map((r) => ({ id: readText(r.id), areaId: readText(r.area_id), title: readText(r.title), status: readText(r.status) })),
      notes: notes.rows.map((r) => ({ id: readText(r.id), notebookId: readNullableText(r.notebook_id), title: readText(r.title), isTemplate: readFlag(r.is_template) })),
      journalEntries: journal.rows.map((r) => ({ id: readText(r.id), entryDate: readText(r.entry_date), title: readNullableText(r.title), isHappyMemory: readFlag(r.is_happy_memory) })),
      habits: habits.rows.map((r) => ({ id: readText(r.id), name: readText(r.name), color: readText(r.color), period: readText(r.period) })),
      contacts: contacts.rows.map((r) => ({ id: readText(r.id), firstName: readText(r.first_name), lastName: readNullableText(r.last_name), category: readText(r.category) }))
    })
  }

  private async push(context: ControllerContext<SyncPushInput>): Promise<ControllerResult<SyncPushOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const maxRes = await context.db.query<Row>('SELECT COALESCE(MAX(version), 0) AS latest FROM sync_changes WHERE owner_id = ?', [ownerId])
    let version = readNumber(maxRes.rows[0]?.latest ?? 0)
    const now = this.clock.now()
    const assigned: SyncPushOutput['assigned'] = []
    for (const change of context.input.changes) {
      version += 1
      const id = newId()
      const isTombstone = change.operation === 'delete'
      await context.db.query(
        'INSERT INTO sync_changes (id, owner_id, device_id, entity_type, entity_id, operation, version, encrypted_delta, encryption_nonce, is_tombstone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, ownerId, context.input.deviceKey, change.entityType, change.entityId, change.operation, version, change.encryptedDelta, change.encryptionNonce, isTombstone, now, now]
      )
      assigned.push({ id, entityType: change.entityType, entityId: change.entityId, version })
    }
    await context.db.query(
      'UPDATE sync_devices SET last_sync_version = ?, last_seen_at = ?, updated_at = ? WHERE owner_id = ? AND device_key = ?',
      [version, now, now, ownerId, context.input.deviceKey]
    )
    return controllerOk({ acceptedCount: assigned.length, latestVersion: version, assigned })
  }

  private async pull(context: ControllerContext<SyncPullQuery>): Promise<ControllerResult<SyncPullOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const conditions = ['owner_id = ?', 'version > ?']
    const params: SqlValue[] = [ownerId, context.input.sinceVersion]
    if (context.input.excludeDeviceKey !== undefined && context.input.excludeDeviceKey !== '') {
      conditions.push('device_id <> ?')
      params.push(context.input.excludeDeviceKey)
    }
    const rows = await context.db.query<Row>(
      `SELECT id, device_id, entity_type, entity_id, operation, version, encrypted_delta, encryption_nonce, is_tombstone, created_at FROM sync_changes WHERE ${conditions.join(' AND ')} ORDER BY version ASC LIMIT ?`,
      [...params, context.input.limit + 1]
    )
    const hasMore = rows.rows.length > context.input.limit
    const slice = rows.rows.slice(0, context.input.limit)
    const maxRes = await context.db.query<Row>('SELECT COALESCE(MAX(version), 0) AS latest FROM sync_changes WHERE owner_id = ?', [ownerId])
    return controllerOk({
      sinceVersion: context.input.sinceVersion,
      latestVersion: readNumber(maxRes.rows[0]?.latest ?? 0),
      hasMore,
      changes: slice.map((r) => ({
        id: readText(r.id),
        deviceId: readText(r.device_id),
        entityType: readText(r.entity_type),
        entityId: readText(r.entity_id),
        operation: readText(r.operation),
        version: readNumber(r.version),
        encryptedDelta: readText(r.encrypted_delta),
        encryptionNonce: readText(r.encryption_nonce),
        isTombstone: readFlag(r.is_tombstone),
        createdAt: readNumber(r.created_at)
      }))
    })
  }

  private async exportArchive(context: ControllerContext<EmptyInput>): Promise<ControllerResult<ExportArchiveOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const counts: Record<string, number> = {}
    const data: Record<string, Array<Record<string, unknown>>> = {}
    for (const entry of exportTables) {
      const res = await context.db.query<Row>(`SELECT * FROM ${entry.table} WHERE owner_id = ? ORDER BY created_at ASC`, [ownerId])
      const cleaned = res.rows.map((row) => sanitizeRow(row, entry.redact))
      data[entry.table] = cleaned
      counts[entry.table] = cleaned.length
    }
    return controllerOk({ schemaVersion: 1, exportedAt: this.clock.now(), ownerId, counts, data })
  }

  private async resetVault(context: ControllerContext<VaultResetInput>): Promise<ControllerResult<VaultResetOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const deletedCounts: Record<string, number> = {}
    for (const table of resetTables) {
      const countRes = await context.db.query<Row>(`SELECT COUNT(*) AS count FROM ${table} WHERE owner_id = ?`, [ownerId])
      const count = readNumber(countRes.rows[0]?.count ?? 0)
      if (count > 0) await context.db.query(`DELETE FROM ${table} WHERE owner_id = ?`, [ownerId])
      deletedCounts[table] = count
    }
    return controllerOk({ resetAt: this.clock.now(), deletedCounts })
  }
}
