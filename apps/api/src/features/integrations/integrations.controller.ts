import type { Context } from 'hono'
import { Controller, Ctx, Get, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { SqlExecutor } from '../../core/ports/database.js'
import { sha256Hex } from '../../shared/crypto.js'
import { newId } from '../../shared/ids.js'
import { countWords, isoWeekKey, parseReconnectIntervalDays, randomUrlToken, toIsoDate } from '../../shared/lifetask.js'
import { readNumber, readText } from '../../shared/rows.js'
import { Clock } from '../../shared/time.js'
import { integrationsPost } from './integrations.post.js'
import { preIngest, preIngestKey, preIssueToken, preTokenId } from './integrations.pre.js'
import {
  ingestContactBodySchema,
  ingestHabitBodySchema,
  ingestJournalBodySchema,
  ingestNoteBodySchema,
  ingestTaskBodySchema,
  type AuthedPayload,
  type IngestContactPayload,
  type IngestHabitPayload,
  type IngestJournalPayload,
  type IngestNotePayload,
  type IngestRecordOutput,
  type IngestTaskPayload,
  type IssuedTokenOutput,
  type IssueTokenInput,
  type RevokedTokenOutput,
  type TokenIdParam,
  type VaultPublicKeyOutput,
  type VerifiedToken
} from './integrations.schemas.js'

type Row = Record<string, unknown>

async function touchToken(db: SqlExecutor, tokenId: string, now: number): Promise<void> {
  await db.query('UPDATE access_tokens SET last_used_at = ?, updated_at = ? WHERE id = ?', [now, now, tokenId])
}

async function findBySource(db: SqlExecutor, table: 'tasks' | 'notes' | 'journal_entries' | 'contacts', ownerId: string, source: string, sourceId: string | null | undefined): Promise<string | null> {
  if (!sourceId) return null
  const res = await db.query<Row>(`SELECT id FROM ${table} WHERE owner_id = ? AND source = ? AND source_id = ? LIMIT 1`, [ownerId, source, sourceId])
  const row = res.rows[0]
  return row ? readText(row.id) : null
}

@Controller('integrations')
export class IntegrationsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly issueOp: OperationDefinition<IssueTokenInput, IssuedTokenOutput, IssuedTokenOutput> = {
    name: 'integrations.issue-token',
    mode: 'write',
    security: { auth: 'session' },
    pre: preIssueToken,
    controller: (context) => this.issueToken(context),
    post: integrationsPost(201)
  }

  private readonly revokeOp: OperationDefinition<TokenIdParam, RevokedTokenOutput, RevokedTokenOutput> = {
    name: 'integrations.revoke-token',
    mode: 'write',
    security: { auth: 'session' },
    pre: preTokenId,
    controller: (context) => this.revokeToken(context),
    post: integrationsPost(200)
  }

  private readonly vaultKeyOp: OperationDefinition<VerifiedToken, VaultPublicKeyOutput, VaultPublicKeyOutput> = {
    name: 'integrations.ingest-vault-key',
    mode: 'read',
    security: { auth: 'public' },
    pre: (context) => preIngestKey(this.clock)(context),
    controller: (context) => this.getVaultKey(context),
    post: integrationsPost(200)
  }

  private readonly ingestTaskOp: OperationDefinition<AuthedPayload<IngestTaskPayload>, IngestRecordOutput, IngestRecordOutput> = {
    name: 'integrations.ingest-task',
    mode: 'write',
    security: { auth: 'public' },
    pre: (context) => preIngest(this.clock, 'ingest:tasks', ingestTaskBodySchema)(context),
    controller: (context) => this.ingestTask(context),
    post: integrationsPost(201)
  }

  private readonly ingestNoteOp: OperationDefinition<AuthedPayload<IngestNotePayload>, IngestRecordOutput, IngestRecordOutput> = {
    name: 'integrations.ingest-note',
    mode: 'write',
    security: { auth: 'public' },
    pre: (context) => preIngest(this.clock, 'ingest:notes', ingestNoteBodySchema)(context),
    controller: (context) => this.ingestNote(context),
    post: integrationsPost(201)
  }

  private readonly ingestJournalOp: OperationDefinition<AuthedPayload<IngestJournalPayload>, IngestRecordOutput, IngestRecordOutput> = {
    name: 'integrations.ingest-journal',
    mode: 'write',
    security: { auth: 'public' },
    pre: (context) => preIngest(this.clock, 'ingest:journal', ingestJournalBodySchema)(context),
    controller: (context) => this.ingestJournal(context),
    post: integrationsPost(201)
  }

  private readonly ingestHabitOp: OperationDefinition<AuthedPayload<IngestHabitPayload>, IngestRecordOutput, IngestRecordOutput> = {
    name: 'integrations.ingest-habit',
    mode: 'write',
    security: { auth: 'public' },
    pre: (context) => preIngest(this.clock, 'ingest:habits', ingestHabitBodySchema)(context),
    controller: (context) => this.ingestHabit(context),
    post: integrationsPost(201)
  }

  private readonly ingestContactOp: OperationDefinition<AuthedPayload<IngestContactPayload>, IngestRecordOutput, IngestRecordOutput> = {
    name: 'integrations.ingest-contact',
    mode: 'write',
    security: { auth: 'public' },
    pre: (context) => preIngest(this.clock, 'ingest:contacts', ingestContactBodySchema)(context),
    controller: (context) => this.ingestContact(context),
    post: integrationsPost(201)
  }

  /**
   * @openapi
   * /integrations/tokens:
   *   post:
   *     tags: [Integrations]
   *     summary: Create a personal one-way ingest access token; the raw token is returned once and only its SHA-256 hash is stored
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [name]
   *             properties:
   *               name:
   *                 type: string
   *               scopes:
   *                 type: array
   *                 items:
   *                   type: string
   *                   enum: [ingest:tasks, ingest:notes, ingest:journal, ingest:habits, ingest:contacts, read:vault-key]
   *               expiresAt:
   *                 type: [integer, 'null']
   *     responses:
   *       201:
   *         description: Newly issued access token (save immediately; never shown again)
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Post('tokens')
  createToken(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.issueOp, 'json')
  }

  /**
   * @openapi
   * /integrations/tokens/{id}/revoke:
   *   post:
   *     tags: [Integrations]
   *     summary: Revoke an existing personal access token
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       200:
   *         description: Token revoked
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('tokens/:id/revoke')
  revoke(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.revokeOp, 'none')
  }

  /**
   * @openapi
   * /integrations/ingest/vault-key:
   *   get:
   *     tags: [Integrations]
   *     summary: Fetch only the account Curve25519 public key so external automations can encrypt payloads before pushing
   *     security:
   *       - accessToken: []
   *     responses:
   *       200:
   *         description: Public key metadata; never exposes private keys or user content
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Get('ingest/vault-key')
  vaultKey(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.vaultKeyOp, 'none')
  }

  /**
   * @openapi
   * /integrations/ingest/tasks:
   *   post:
   *     tags: [Integrations]
   *     summary: One-way push a task via Zapier, Apple Shortcuts, bookmarklet or API with source/sourceId deduplication
   *     security:
   *       - accessToken: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [areaId, title]
   *             properties:
   *               areaId:
   *                 type: string
   *                 format: uuid
   *               title:
   *                 type: string
   *               description:
   *                 type: [string, 'null']
   *               source:
   *                 type: string
   *               sourceId:
   *                 type: [string, 'null']
   *               isEncrypted:
   *                 type: boolean
   *               encryptionNonce:
   *                 type: [string, 'null']
   *     responses:
   *       201:
   *         description: Task accepted or deduplicated
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('ingest/tasks')
  pushTask(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.ingestTaskOp, 'json')
  }

  /**
   * @openapi
   * /integrations/ingest/notes:
   *   post:
   *     tags: [Integrations]
   *     summary: One-way push a note using a personal access token
   *     security:
   *       - accessToken: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [title]
   *             properties:
   *               notebookId:
   *                 type: [string, 'null']
   *                 format: uuid
   *               title:
   *                 type: string
   *               content:
   *                 type: string
   *               source:
   *                 type: string
   *               sourceId:
   *                 type: [string, 'null']
   *               isEncrypted:
   *                 type: boolean
   *               encryptionNonce:
   *                 type: [string, 'null']
   *     responses:
   *       201:
   *         description: Note accepted or deduplicated
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('ingest/notes')
  pushNote(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.ingestNoteOp, 'json')
  }

  /**
   * @openapi
   * /integrations/ingest/journal:
   *   post:
   *     tags: [Integrations]
   *     summary: One-way push a journal entry using a personal access token
   *     security:
   *       - accessToken: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [content]
   *             properties:
   *               entryDate:
   *                 type: string
   *               title:
   *                 type: [string, 'null']
   *               content:
   *                 type: string
   *               isHappyMemory:
   *                 type: boolean
   *               source:
   *                 type: string
   *               sourceId:
   *                 type: [string, 'null']
   *               isEncrypted:
   *                 type: boolean
   *               encryptionNonce:
   *                 type: [string, 'null']
   *     responses:
   *       201:
   *         description: Journal entry accepted or deduplicated
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   */
  @Post('ingest/journal')
  pushJournal(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.ingestJournalOp, 'json')
  }

  /**
   * @openapi
   * /integrations/ingest/habits:
   *   post:
   *     tags: [Integrations]
   *     summary: One-way push a habit log entry by Habit ID via Shortcuts, Zapier or API
   *     security:
   *       - accessToken: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [habitId]
   *             properties:
   *               habitId:
   *                 type: string
   *                 format: uuid
   *               logDate:
   *                 type: string
   *               count:
   *                 type: integer
   *                 minimum: 1
   *               note:
   *                 type: [string, 'null']
   *               source:
   *                 type: string
   *     responses:
   *       201:
   *         description: Habit log recorded
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('ingest/habits')
  pushHabit(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.ingestHabitOp, 'json')
  }

  /**
   * @openapi
   * /integrations/ingest/contacts:
   *   post:
   *     tags: [Integrations]
   *     summary: One-way push a personal CRM contact using a personal access token
   *     security:
   *       - accessToken: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [firstName]
   *             properties:
   *               firstName:
   *                 type: string
   *               lastName:
   *                 type: [string, 'null']
   *               category:
   *                 type: string
   *               intention:
   *                 type: string
   *               reconnectCadence:
   *                 type: [string, 'null']
   *               source:
   *                 type: string
   *               sourceId:
   *                 type: [string, 'null']
   *               isEncrypted:
   *                 type: boolean
   *               encryptionNonce:
   *                 type: [string, 'null']
   *     responses:
   *       201:
   *         description: Contact accepted or deduplicated
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   */
  @Post('ingest/contacts')
  pushContact(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.ingestContactOp, 'json')
  }

  private async issueToken(context: ControllerContext<IssueTokenInput>): Promise<ControllerResult<IssuedTokenOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const expiresAt = context.input.expiresAt ?? null
    if (expiresAt !== null && expiresAt <= now) return controllerFail('VALIDATION_FAILED', 'expiresAt must be in the future', 400)
    const raw = `lt_${randomUrlToken(40)}`
    const tokenHash = await sha256Hex(raw)
    const tokenPrefix = raw.slice(0, 11)
    const id = newId()
    const scopes = [...new Set(context.input.scopes)]
    await context.db.query(
      'INSERT INTO access_tokens (id, owner_id, name, token_prefix, token_hash, scopes, last_used_at, expires_at, is_revoked, revoked_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, ownerId, context.input.name, tokenPrefix, tokenHash, scopes.join(','), null, expiresAt, false, null, now, now]
    )
    return controllerOk({ id, name: context.input.name, tokenPrefix, scopes, expiresAt, createdAt: now, token: raw })
  }

  private async revokeToken(context: ControllerContext<TokenIdParam>): Promise<ControllerResult<RevokedTokenOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const existing = await context.db.query<Row>('SELECT id FROM access_tokens WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    if (!existing.rows[0]) return controllerFail('NOT_FOUND', 'Access token not found', 404)
    const now = this.clock.now()
    await context.db.query('UPDATE access_tokens SET is_revoked = ?, revoked_at = ?, updated_at = ? WHERE id = ? AND owner_id = ?', [true, now, now, context.input.id, ownerId])
    return controllerOk({ id: context.input.id, isRevoked: true, revokedAt: now })
  }

  private async getVaultKey(context: ControllerContext<VerifiedToken>): Promise<ControllerResult<VaultPublicKeyOutput>> {
    const res = await context.db.query<Row>(
      'SELECT algorithm, public_key, key_version FROM user_vaults WHERE owner_id = ? ORDER BY key_version DESC LIMIT 1',
      [context.input.ownerId]
    )
    const row = res.rows[0]
    if (!row) return controllerFail('NOT_FOUND', 'User vault has not been initialized', 404)
    return controllerOk({ algorithm: readText(row.algorithm), publicKey: readText(row.public_key), keyVersion: readNumber(row.key_version) })
  }

  private async ingestTask(context: ControllerContext<AuthedPayload<IngestTaskPayload>>): Promise<ControllerResult<IngestRecordOutput>> {
    const { token, payload } = context.input
    const now = this.clock.now()
    const areaRes = await context.db.query<Row>('SELECT id, default_section FROM areas WHERE id = ? AND owner_id = ?', [payload.areaId, token.ownerId])
    const area = areaRes.rows[0]
    if (!area) return controllerFail('NOT_FOUND', 'Target area not found', 404)
    if (payload.goalId) {
      const goalRes = await context.db.query<Row>('SELECT id FROM goals WHERE id = ? AND owner_id = ?', [payload.goalId, token.ownerId])
      if (!goalRes.rows[0]) return controllerFail('NOT_FOUND', 'Target goal not found', 404)
    }
    const duplicate = await findBySource(context.db, 'tasks', token.ownerId, payload.source, payload.sourceId)
    await touchToken(context.db, token.tokenId, now)
    if (duplicate !== null) return controllerOk({ id: duplicate, entity: 'task', deduplicated: true })
    const id = newId()
    const status = payload.status ?? readText(area.default_section)
    await context.db.query(
      'INSERT INTO tasks (id, owner_id, area_id, goal_id, title, description, extracted_links_json, status, motivation, eisenhower_quadrant, is_important, is_urgent, planned_date, priority, aged_from_at, estimate_minutes, progress_percent, scheduled_date, surfaced_at, just_came_up, is_pinned, is_completed, completed_at, recurrence_rule, source, source_id, sort_order, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        id,
        token.ownerId,
        payload.areaId,
        payload.goalId ?? null,
        payload.title,
        payload.description ?? null,
        '[]',
        status,
        payload.motivation ?? null,
        null,
        false,
        false,
        null,
        payload.priority,
        now,
        payload.estimateMinutes ?? null,
        0,
        payload.scheduledDate ?? null,
        null,
        false,
        false,
        false,
        null,
        null,
        payload.source,
        payload.sourceId ?? null,
        0,
        payload.isEncrypted,
        payload.encryptionNonce ?? null,
        now,
        now
      ]
    )
    return controllerOk({ id, entity: 'task', deduplicated: false })
  }

  private async ingestNote(context: ControllerContext<AuthedPayload<IngestNotePayload>>): Promise<ControllerResult<IngestRecordOutput>> {
    const { token, payload } = context.input
    const now = this.clock.now()
    if (payload.notebookId) {
      const nbRes = await context.db.query<Row>('SELECT id FROM notebooks WHERE id = ? AND owner_id = ?', [payload.notebookId, token.ownerId])
      if (!nbRes.rows[0]) return controllerFail('NOT_FOUND', 'Target notebook not found', 404)
    }
    const duplicate = await findBySource(context.db, 'notes', token.ownerId, payload.source, payload.sourceId)
    await touchToken(context.db, token.tokenId, now)
    if (duplicate !== null) return controllerOk({ id: duplicate, entity: 'note', deduplicated: true })
    const id = newId()
    await context.db.query(
      'INSERT INTO notes (id, owner_id, notebook_id, title, content, tags_json, is_pinned, is_template, is_archived, calendar_event_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, token.ownerId, payload.notebookId ?? null, payload.title, payload.content, JSON.stringify(payload.tags), payload.isPinned, false, false, null, payload.source, payload.sourceId ?? null, payload.isEncrypted ? 0 : countWords(payload.content), payload.isEncrypted, payload.encryptionNonce ?? null, now, now]
    )
    return controllerOk({ id, entity: 'note', deduplicated: false })
  }

  private async ingestJournal(context: ControllerContext<AuthedPayload<IngestJournalPayload>>): Promise<ControllerResult<IngestRecordOutput>> {
    const { token, payload } = context.input
    const now = this.clock.now()
    const duplicate = await findBySource(context.db, 'journal_entries', token.ownerId, payload.source, payload.sourceId)
    await touchToken(context.db, token.tokenId, now)
    if (duplicate !== null) return controllerOk({ id: duplicate, entity: 'journal_entry', deduplicated: true })
    const entryDate = payload.entryDate ?? toIsoDate(now)
    const id = newId()
    await context.db.query(
      'INSERT INTO journal_entries (id, owner_id, entry_date, year_month, year, title, content, is_happy_memory, happy_memory_excerpt, template_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, token.ownerId, entryDate, entryDate.slice(0, 7), entryDate.slice(0, 4), payload.title ?? null, payload.content, payload.isHappyMemory, payload.happyMemoryExcerpt ?? null, null, payload.source, payload.sourceId ?? null, payload.isEncrypted ? 0 : countWords(payload.content), payload.isEncrypted, payload.encryptionNonce ?? null, now, now]
    )
    return controllerOk({ id, entity: 'journal_entry', deduplicated: false })
  }

  private async ingestHabit(context: ControllerContext<AuthedPayload<IngestHabitPayload>>): Promise<ControllerResult<IngestRecordOutput>> {
    const { token, payload } = context.input
    const now = this.clock.now()
    const habitRes = await context.db.query<Row>('SELECT id, period, target_count, tracking_mode FROM habits WHERE id = ? AND owner_id = ?', [payload.habitId, token.ownerId])
    const habit = habitRes.rows[0]
    if (!habit) return controllerFail('NOT_FOUND', 'Target habit not found', 404)
    const logDate = payload.logDate ?? toIsoDate(now)
    const weekKey = isoWeekKey(logDate)
    const existingRes = await context.db.query<Row>('SELECT id, count FROM habit_logs WHERE owner_id = ? AND habit_id = ? AND log_date = ? ORDER BY created_at DESC LIMIT 1', [token.ownerId, payload.habitId, logDate])
    const existing = existingRes.rows[0]
    const prevCount = existing ? readNumber(existing.count) : 0
    const nextCount = readText(habit.tracking_mode) === 'once' ? 1 : prevCount + payload.count
    const threshold = readText(habit.period) === 'day' ? readNumber(habit.target_count) : 1
    const status = nextCount >= threshold ? 'completed' : 'partial'
    let id: string
    if (existing) {
      id = readText(existing.id)
      await context.db.query('UPDATE habit_logs SET count = ?, status = ?, note = COALESCE(?, note), source = ?, logged_at = ?, updated_at = ? WHERE id = ? AND owner_id = ?', [nextCount, status, payload.note ?? null, payload.source, now, now, id, token.ownerId])
    } else {
      id = newId()
      await context.db.query(
        'INSERT INTO habit_logs (id, owner_id, habit_id, log_date, week_key, count, status, note, source, logged_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, token.ownerId, payload.habitId, logDate, weekKey, nextCount, status, payload.note ?? null, payload.source, now, now, now]
      )
    }
    await touchToken(context.db, token.tokenId, now)
    return controllerOk({ id, entity: 'habit_log', deduplicated: false })
  }

  private async ingestContact(context: ControllerContext<AuthedPayload<IngestContactPayload>>): Promise<ControllerResult<IngestRecordOutput>> {
    const { token, payload } = context.input
    const now = this.clock.now()
    const duplicate = await findBySource(context.db, 'contacts', token.ownerId, payload.source, payload.sourceId)
    await touchToken(context.db, token.tokenId, now)
    if (duplicate !== null) return controllerOk({ id: duplicate, entity: 'contact', deduplicated: true })
    const intervalDays = parseReconnectIntervalDays(payload.reconnectCadence ?? null, null)
    const id = newId()
    await context.db.query(
      'INSERT INTO contacts (id, owner_id, first_name, last_name, nickname, avatar_file_id, avatar_color, category, intention, reconnect_cadence, reconnect_interval_days, last_connected_at, next_reconnect_at, birthday, custom_fields_json, is_archived, source, source_id, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, token.ownerId, payload.firstName, payload.lastName ?? null, payload.nickname ?? null, null, payload.avatarColor, payload.category, payload.intention, payload.reconnectCadence ?? null, intervalDays, null, null, payload.birthday ?? null, '[]', false, payload.source, payload.sourceId ?? null, payload.isEncrypted, payload.encryptionNonce ?? null, now, now]
    )
    return controllerOk({ id, entity: 'contact', deduplicated: false })
  }
}
