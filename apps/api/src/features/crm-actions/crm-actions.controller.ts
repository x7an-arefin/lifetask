import type { Context } from 'hono'
import { Controller, Ctx, Get, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import { newId } from '../../shared/ids.js'
import { DAY_MS, parseReconnectIntervalDays, toIsoDate } from '../../shared/lifetask.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import { Clock } from '../../shared/time.js'
import { crmPost } from './crm-actions.post.js'
import { preBirthdays, preOverdue, preReconnect } from './crm-actions.pre.js'
import type { BirthdaysQuery, OverdueContactsOutput, OverdueQuery, ReconnectInput, ReconnectOutput, UpcomingBirthdaysOutput } from './crm-actions.schemas.js'

type Row = Record<string, unknown>

function daysUntilBirthday(birthday: string, asOfMs: number): number | null {
  const full = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday.trim())
  const monthDay = /^--(\d{2})-(\d{2})$/.exec(birthday.trim())
  const month = full ? Number(full[2]) : monthDay ? Number(monthDay[1]) : null
  const day = full ? Number(full[3]) : monthDay ? Number(monthDay[2]) : null
  if (month === null || day === null || month < 1 || month > 12 || day < 1 || day > 31) return null
  const now = new Date(asOfMs)
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  let nextUtc = Date.UTC(now.getUTCFullYear(), month - 1, day)
  if (nextUtc < todayUtc) nextUtc = Date.UTC(now.getUTCFullYear() + 1, month - 1, day)
  return Math.round((nextUtc - todayUtc) / DAY_MS)
}

@Controller('crm-actions')
export class CrmActionsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly overdueOp: OperationDefinition<OverdueQuery, OverdueContactsOutput, OverdueContactsOutput> = {
    name: 'crm-actions.overdue',
    mode: 'read',
    security: { auth: 'session' },
    pre: preOverdue,
    controller: (context) => this.getOverdue(context),
    post: crmPost(200)
  }

  private readonly reconnectOp: OperationDefinition<ReconnectInput, ReconnectOutput, ReconnectOutput> = {
    name: 'crm-actions.reconnect',
    mode: 'write',
    security: { auth: 'session' },
    pre: preReconnect,
    controller: (context) => this.logReconnect(context),
    post: crmPost(200)
  }

  private readonly birthdaysOp: OperationDefinition<BirthdaysQuery, UpcomingBirthdaysOutput, UpcomingBirthdaysOutput> = {
    name: 'crm-actions.upcoming-birthdays',
    mode: 'read',
    security: { auth: 'session' },
    pre: preBirthdays,
    controller: (context) => this.getBirthdays(context),
    post: crmPost(200)
  }

  /**
   * @openapi
   * /crm-actions/overdue:
   *   get:
   *     tags: [CRM Actions]
   *     summary: List contacts overdue for a reconnect check-in with overdue day counts
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: asOf
   *         schema:
   *           type: integer
   *     responses:
   *       200:
   *         description: Overdue contacts sorted oldest first and total count
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('overdue')
  overdue(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.overdueOp, 'none')
  }

  /**
   * @openapi
   * /crm-actions/contacts/{id}/reconnect:
   *   post:
   *     tags: [CRM Actions]
   *     summary: Record a reconnection, advance the next reminder from the cadence and optionally log a memory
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
   *               reconnectedAt:
   *                 type: integer
   *               memoryContent:
   *                 type: string
   *               kind:
   *                 type: string
   *                 enum: [memory, note, checkin, gift]
   *               isHappyMemory:
   *                 type: boolean
   *               isEncrypted:
   *                 type: boolean
   *               encryptionNonce:
   *                 type: string
   *     responses:
   *       200:
   *         description: Updated reconnect timestamps and optional memory id
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('contacts/:id/reconnect')
  reconnect(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.reconnectOp, 'json')
  }

  /**
   * @openapi
   * /crm-actions/upcoming-birthdays:
   *   get:
   *     tags: [CRM Actions]
   *     summary: List non-archived contacts with birthdays occurring within the requested horizon
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: daysAhead
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 366
   *           default: 30
   *       - in: query
   *         name: asOf
   *         schema:
   *           type: integer
   *     responses:
   *       200:
   *         description: Upcoming birthdays ordered by proximity
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('upcoming-birthdays')
  birthdays(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.birthdaysOp, 'none')
  }

  private async getOverdue(context: ControllerContext<OverdueQuery>): Promise<ControllerResult<OverdueContactsOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const asOf = context.input.asOf ?? this.clock.now()
    const rows = await context.db.query<Row>(
      'SELECT id, first_name, last_name, category, intention, avatar_color, reconnect_cadence, last_connected_at, next_reconnect_at, is_encrypted FROM contacts WHERE owner_id = ? AND is_archived = ? AND next_reconnect_at IS NOT NULL AND next_reconnect_at <= ? ORDER BY next_reconnect_at ASC',
      [ownerId, false, asOf]
    )
    const items = rows.rows.map((row) => {
      const nextAt = readNumber(row.next_reconnect_at)
      return {
        id: readText(row.id),
        firstName: readText(row.first_name),
        lastName: readNullableText(row.last_name),
        category: readText(row.category),
        intention: readText(row.intention),
        avatarColor: readText(row.avatar_color),
        reconnectCadence: readNullableText(row.reconnect_cadence),
        lastConnectedAt: readNullableNumber(row.last_connected_at),
        nextReconnectAt: nextAt,
        overdueDays: Math.max(0, Math.floor((asOf - nextAt) / DAY_MS)),
        isEncrypted: readFlag(row.is_encrypted)
      }
    })
    return controllerOk({ asOf, overdueCount: items.length, items })
  }

  private async logReconnect(context: ControllerContext<ReconnectInput>): Promise<ControllerResult<ReconnectOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const existingRes = await context.db.query<Row>(
      'SELECT id, reconnect_cadence, reconnect_interval_days FROM contacts WHERE id = ? AND owner_id = ?',
      [context.input.id, ownerId]
    )
    const contact = existingRes.rows[0]
    if (!contact) return controllerFail('NOT_FOUND', 'Contact not found', 404)
    const now = this.clock.now()
    const reconnectedAt = context.input.reconnectedAt ?? now
    const intervalDays = parseReconnectIntervalDays(readNullableText(contact.reconnect_cadence), readNullableNumber(contact.reconnect_interval_days))
    const nextReconnectAt = intervalDays !== null ? reconnectedAt + intervalDays * DAY_MS : null
    await context.db.query(
      'UPDATE contacts SET last_connected_at = ?, next_reconnect_at = ?, reconnect_interval_days = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
      [reconnectedAt, nextReconnectAt, intervalDays, now, context.input.id, ownerId]
    )
    let memoryId: string | null = null
    if (context.input.memoryContent !== undefined && context.input.memoryContent.trim() !== '') {
      memoryId = newId()
      await context.db.query(
        'INSERT INTO contact_memories (id, owner_id, contact_id, memory_date, kind, content, is_happy_memory, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          memoryId,
          ownerId,
          context.input.id,
          toIsoDate(reconnectedAt),
          context.input.kind,
          context.input.memoryContent,
          context.input.isHappyMemory,
          context.input.isEncrypted,
          context.input.encryptionNonce ?? null,
          now,
          now
        ]
      )
    }
    return controllerOk({ contactId: context.input.id, lastConnectedAt: reconnectedAt, nextReconnectAt, intervalDays, memoryId })
  }

  private async getBirthdays(context: ControllerContext<BirthdaysQuery>): Promise<ControllerResult<UpcomingBirthdaysOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const asOf = context.input.asOf ?? this.clock.now()
    const rows = await context.db.query<Row>(
      'SELECT id, first_name, last_name, birthday, avatar_color, is_encrypted FROM contacts WHERE owner_id = ? AND is_archived = ? AND birthday IS NOT NULL',
      [ownerId, false]
    )
    const items: UpcomingBirthdaysOutput['items'] = []
    for (const row of rows.rows) {
      const birthday = readText(row.birthday)
      const daysUntil = daysUntilBirthday(birthday, asOf)
      if (daysUntil === null || daysUntil > context.input.daysAhead) continue
      items.push({
        id: readText(row.id),
        firstName: readText(row.first_name),
        lastName: readNullableText(row.last_name),
        birthday,
        daysUntil,
        avatarColor: readText(row.avatar_color),
        isEncrypted: readFlag(row.is_encrypted)
      })
    }
    items.sort((a, b) => a.daysUntil - b.daysUntil || a.firstName.localeCompare(b.firstName))
    return controllerOk({ daysAhead: context.input.daysAhead, items })
  }
}
