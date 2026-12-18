import { preSearchHabitLogs } from './habit-logs.pre.js'
import { searchHabitLogsPost } from './habit-logs.post.js'
import { searchHabitLogs } from './habit-logs.repository.js'
import type { SearchHabitLogsInput, HabitLogsSearchResult } from './habit-logs.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createHabitLogPost, deleteHabitLogPost, getHabitLogPost, listHabitLogsPost, updateHabitLogPost } from './habit-logs.post.js'
import { preCreateHabitLog, preHabitLogId, preListHabitLogs, preUpdateHabitLog } from './habit-logs.pre.js'
import { deleteHabitLog, findHabitLog, insertHabitLog, listHabitLogs, updateHabitLog } from './habit-logs.repository.js'
import type { ListHabitLogsInput, HabitLog, HabitLogAttributes, HabitLogIdInput, HabitLogList, UpdateHabitLogInput } from './habit-logs.schemas.js'

function canAccess(principal: Principal | null, habitLog: HabitLog): principal is Principal {
  return principal !== null && (habitLog.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Habit log not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     HabitLogInput:
 *       type: object
 *       required: [habitId, logDate, weekKey, count, status, loggedAt]
 *       properties:
 *         habitId:
 *           type: string
 *           maxLength: 36
 *           description: "Habit UUID"
 *         logDate:
 *           type: string
 *           maxLength: 32
 *           description: "Calendar date in YYYY-MM-DD format"
 *         weekKey:
 *           type: string
 *           maxLength: 32
 *           description: "ISO week key such as 2026-W51"
 *         count:
 *           type: integer
 *           minimum: 0
 *           maximum: 1000
 *           description: "Logged count for the day; 0 when skipped"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "completed, partial, or skipped"
 *         note:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Optional note for this log entry"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "manual, bulk, calendar, next_habit, api, shortcuts, or zapier"
 *         loggedAt:
 *           type: integer
 *           minimum: 0
 *           description: "Timestamp recorded in epoch ms"
 *     HabitLogChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         habitId:
 *           type: string
 *           maxLength: 36
 *           description: "Habit UUID"
 *         logDate:
 *           type: string
 *           maxLength: 32
 *           description: "Calendar date in YYYY-MM-DD format"
 *         weekKey:
 *           type: string
 *           maxLength: 32
 *           description: "ISO week key such as 2026-W51"
 *         count:
 *           type: integer
 *           minimum: 0
 *           maximum: 1000
 *           description: "Logged count for the day; 0 when skipped"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "completed, partial, or skipped"
 *         note:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Optional note for this log entry"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "manual, bulk, calendar, next_habit, api, shortcuts, or zapier"
 *         loggedAt:
 *           type: integer
 *           minimum: 0
 *           description: "Timestamp recorded in epoch ms"
 *     HabitLog:
 *       allOf:
 *         - $ref: '#/components/schemas/HabitLogInput'
 *         - type: object
 *           required: [id, ownerId, createdAt, updatedAt]
 *           properties:
 *             id:
 *               type: string
 *               format: uuid
 *             ownerId:
 *               type: string
 *             createdAt:
 *               type: integer
 *               description: Unix epoch milliseconds
 *             updatedAt:
 *               type: integer
 *               description: Unix epoch milliseconds
 *     HabitLogList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/HabitLog'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('habit-logs')
export class HabitLogsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListHabitLogsInput, HabitLog[], HabitLogList> = {
    name: 'habit-logs.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habitLog', action: 'read' } },
    pre: preListHabitLogs,
    controller: (context) => this.listHabitLogs(context),
    post: listHabitLogsPost
  }

  private readonly getOperation: OperationDefinition<HabitLogIdInput, HabitLog, HabitLog> = {
    name: 'habit-logs.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habitLog', action: 'read' } },
    pre: preHabitLogId,
    controller: (context) => this.getHabitLog(context),
    post: getHabitLogPost
  }

  private readonly createOperation: OperationDefinition<HabitLogAttributes, HabitLog, HabitLog> = {
    name: 'habit-logs.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habitLog', action: 'create' } },
    pre: preCreateHabitLog,
    controller: (context) => this.createHabitLog(context),
    post: createHabitLogPost
  }

  private readonly updateOperation: OperationDefinition<UpdateHabitLogInput, HabitLog, HabitLog> = {
    name: 'habit-logs.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habitLog', action: 'update' } },
    pre: preUpdateHabitLog,
    controller: (context) => this.updateHabitLog(context),
    post: updateHabitLogPost
  }

  private readonly deleteOperation: OperationDefinition<HabitLogIdInput, HabitLog, null> = {
    name: 'habit-logs.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habitLog', action: 'delete' } },
    pre: preHabitLogId,
    controller: (context) => this.deleteHabitLog(context),
    post: deleteHabitLogPost
  }

  /**
   * @openapi
   * /habit-logs:
   *   get:
   *     tags: [Habit logs]
   *     summary: List habit logs visible to the caller
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 100
   *           default: 20
   *       - in: query
   *         name: offset
   *         schema:
   *           type: integer
   *           minimum: 0
   *           default: 0
   *     responses:
   *       200:
   *         description: A page of habit logs
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitLogList'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   */
  @Get()
  list(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.listOperation, 'none')
  }

  /**
   * @openapi
   * /habit-logs:
   *   post:
   *     tags: [Habit logs]
   *     summary: Create a habit log
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/HabitLogInput'
   *     responses:
   *       201:
   *         description: The created habit log
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitLog'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   */
  @Post()
  create(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.createOperation)
  }

  private readonly searchOperation: OperationDefinition<SearchHabitLogsInput, HabitLogsSearchResult, HabitLogsSearchResult> = {
    name: 'habit-logs.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habitLog', action: 'read' } },
    pre: preSearchHabitLogs,
    controller: (context) => this.searchHabitLogs(context),
    post: searchHabitLogsPost
  }

  /**
   * @openapi
   * /habit-logs/search:
   *   get:
   *     tags: [Habit logs]
   *     summary: Search habit logs with filtered facets
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: q
   *         schema:
   *           type: string
   *           maxLength: 200
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 100
   *           default: 20
   *       - in: query
   *         name: offset
   *         schema:
   *           type: integer
   *           minimum: 0
   *           default: 0
   *       - in: query
   *         name: sort
   *         schema:
   *           type: string
   *           enum: [logDate, loggedAt, count, createdAt]
   *           default: logDate
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: habitId
   *         schema:
   *           type: string
   *       - in: query
   *         name: logDate
   *         schema:
   *           type: string
   *       - in: query
   *         name: weekKey
   *         schema:
   *           type: string
   *       - in: query
   *         name: status
   *         schema:
   *           type: string
   *       - in: query
   *         name: source
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Matching items, total and facet counts after all filters; at most 100 values per facet
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 data:
   *                   type: object
   *                   properties:
   *                     items:
   *                       type: array
   *                       items:
   *                         $ref: '#/components/schemas/HabitLog'
   *                     total:
   *                       type: integer
   *                     limit:
   *                       type: integer
   *                     offset:
   *                       type: integer
   *                     facets:
   *                       type: object
   *                       additionalProperties:
   *                         type: array
   *                         items:
   *                           type: object
   *                           properties:
   *                             value:
   *                               type: [string, 'null']
   *                             count:
   *                               type: integer
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('search')
  search(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.searchOperation, 'none')
  }

  private async searchHabitLogs(context: ControllerContext<SearchHabitLogsInput>): Promise<ControllerResult<HabitLogsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchHabitLogs(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /habit-logs/{id}:
   *   get:
   *     tags: [Habit logs]
   *     summary: Fetch one habit log
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *           format: uuid
   *     responses:
   *       200:
   *         description: The habit log
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitLog'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Get(':id')
  get(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.getOperation, 'none')
  }

  /**
   * @openapi
   * /habit-logs/{id}:
   *   patch:
   *     tags: [Habit logs]
   *     summary: Update a habit log
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *           format: uuid
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/HabitLogChanges'
   *     responses:
   *       200:
   *         description: The updated habit log
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitLog'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Patch(':id')
  update(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.updateOperation)
  }

  /**
   * @openapi
   * /habit-logs/{id}:
   *   delete:
   *     tags: [Habit logs]
   *     summary: Delete a habit log
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *           format: uuid
   *     responses:
   *       204:
   *         description: The habit log was deleted
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Delete(':id')
  remove(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.deleteOperation, 'none')
  }

  private async listHabitLogs(context: ControllerContext<ListHabitLogsInput>): Promise<ControllerResult<HabitLog[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listHabitLogs(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getHabitLog(context: ControllerContext<HabitLogIdInput>): Promise<ControllerResult<HabitLog>> {
    const existing = await findHabitLog(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createHabitLog(context: ControllerContext<HabitLogAttributes>): Promise<ControllerResult<HabitLog>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const habitLog: HabitLog = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertHabitLog(context.db, habitLog)
    return controllerOk(habitLog)
  }

  private async updateHabitLog(context: ControllerContext<UpdateHabitLogInput>): Promise<ControllerResult<HabitLog>> {
    const existing = await findHabitLog(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateHabitLog(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteHabitLog(context: ControllerContext<HabitLogIdInput>): Promise<ControllerResult<HabitLog>> {
    const existing = await findHabitLog(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteHabitLog(context.db, existing.id)
    return controllerOk(existing)
  }
}
