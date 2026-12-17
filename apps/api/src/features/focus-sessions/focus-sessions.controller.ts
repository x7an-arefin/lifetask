import { preSearchFocusSessions } from './focus-sessions.pre.js'
import { searchFocusSessionsPost } from './focus-sessions.post.js'
import { searchFocusSessions } from './focus-sessions.repository.js'
import type { SearchFocusSessionsInput, FocusSessionsSearchResult } from './focus-sessions.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createFocusSessionPost, deleteFocusSessionPost, getFocusSessionPost, listFocusSessionsPost, updateFocusSessionPost } from './focus-sessions.post.js'
import { preCreateFocusSession, preFocusSessionId, preListFocusSessions, preUpdateFocusSession } from './focus-sessions.pre.js'
import { deleteFocusSession, findFocusSession, insertFocusSession, listFocusSessions, updateFocusSession } from './focus-sessions.repository.js'
import type { ListFocusSessionsInput, FocusSession, FocusSessionAttributes, FocusSessionIdInput, FocusSessionList, UpdateFocusSessionInput } from './focus-sessions.schemas.js'

function canAccess(principal: Principal | null, focusSession: FocusSession): principal is Principal {
  return principal !== null && (focusSession.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Focus session not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     FocusSessionInput:
 *       type: object
 *       required: [taskId, areaId, durationMinutes, status, startedAt, endsAt, bellEnabled]
 *       properties:
 *         taskId:
 *           type: string
 *           maxLength: 36
 *           description: "Target Task UUID"
 *         areaId:
 *           type: string
 *           maxLength: 36
 *           description: "Area UUID for reporting"
 *         durationMinutes:
 *           type: integer
 *           minimum: 1
 *           maximum: 240
 *           description: "Planned focus burst length in minutes"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "running, paused, completed, or cancelled"
 *         startedAt:
 *           type: integer
 *           minimum: 0
 *           description: "Session start timestamp in epoch ms"
 *         endsAt:
 *           type: integer
 *           minimum: 0
 *           description: "Expected end timestamp in epoch ms for live cross-device sync"
 *         pausedRemainingMs:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Remaining milliseconds captured when paused"
 *         endedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Actual end timestamp when completed or cancelled"
 *         deviceLabel:
 *           type: [string, 'null']
 *           maxLength: 120
 *           description: "Optional label of the device that started the timer"
 *         bellEnabled:
 *           type: boolean
 *           description: "Whether to play an audio bell upon completion"
 *     FocusSessionChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         taskId:
 *           type: string
 *           maxLength: 36
 *           description: "Target Task UUID"
 *         areaId:
 *           type: string
 *           maxLength: 36
 *           description: "Area UUID for reporting"
 *         durationMinutes:
 *           type: integer
 *           minimum: 1
 *           maximum: 240
 *           description: "Planned focus burst length in minutes"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "running, paused, completed, or cancelled"
 *         startedAt:
 *           type: integer
 *           minimum: 0
 *           description: "Session start timestamp in epoch ms"
 *         endsAt:
 *           type: integer
 *           minimum: 0
 *           description: "Expected end timestamp in epoch ms for live cross-device sync"
 *         pausedRemainingMs:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Remaining milliseconds captured when paused"
 *         endedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Actual end timestamp when completed or cancelled"
 *         deviceLabel:
 *           type: [string, 'null']
 *           maxLength: 120
 *           description: "Optional label of the device that started the timer"
 *         bellEnabled:
 *           type: boolean
 *           description: "Whether to play an audio bell upon completion"
 *     FocusSession:
 *       allOf:
 *         - $ref: '#/components/schemas/FocusSessionInput'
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
 *     FocusSessionList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/FocusSession'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('focus-sessions')
export class FocusSessionsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListFocusSessionsInput, FocusSession[], FocusSessionList> = {
    name: 'focus-sessions.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'focusSession', action: 'read' } },
    pre: preListFocusSessions,
    controller: (context) => this.listFocusSessions(context),
    post: listFocusSessionsPost
  }

  private readonly getOperation: OperationDefinition<FocusSessionIdInput, FocusSession, FocusSession> = {
    name: 'focus-sessions.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'focusSession', action: 'read' } },
    pre: preFocusSessionId,
    controller: (context) => this.getFocusSession(context),
    post: getFocusSessionPost
  }

  private readonly createOperation: OperationDefinition<FocusSessionAttributes, FocusSession, FocusSession> = {
    name: 'focus-sessions.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'focusSession', action: 'create' } },
    pre: preCreateFocusSession,
    controller: (context) => this.createFocusSession(context),
    post: createFocusSessionPost
  }

  private readonly updateOperation: OperationDefinition<UpdateFocusSessionInput, FocusSession, FocusSession> = {
    name: 'focus-sessions.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'focusSession', action: 'update' } },
    pre: preUpdateFocusSession,
    controller: (context) => this.updateFocusSession(context),
    post: updateFocusSessionPost
  }

  private readonly deleteOperation: OperationDefinition<FocusSessionIdInput, FocusSession, null> = {
    name: 'focus-sessions.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'focusSession', action: 'delete' } },
    pre: preFocusSessionId,
    controller: (context) => this.deleteFocusSession(context),
    post: deleteFocusSessionPost
  }

  /**
   * @openapi
   * /focus-sessions:
   *   get:
   *     tags: [Focus sessions]
   *     summary: List focus sessions visible to the caller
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
   *         description: A page of focus sessions
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/FocusSessionList'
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
   * /focus-sessions:
   *   post:
   *     tags: [Focus sessions]
   *     summary: Create a focus session
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/FocusSessionInput'
   *     responses:
   *       201:
   *         description: The created focus session
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/FocusSession'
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

  private readonly searchOperation: OperationDefinition<SearchFocusSessionsInput, FocusSessionsSearchResult, FocusSessionsSearchResult> = {
    name: 'focus-sessions.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'focusSession', action: 'read' } },
    pre: preSearchFocusSessions,
    controller: (context) => this.searchFocusSessions(context),
    post: searchFocusSessionsPost
  }

  /**
   * @openapi
   * /focus-sessions/search:
   *   get:
   *     tags: [Focus sessions]
   *     summary: Search focus sessions with filtered facets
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
   *           enum: [startedAt, endsAt, createdAt, updatedAt]
   *           default: startedAt
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: taskId
   *         schema:
   *           type: string
   *       - in: query
   *         name: areaId
   *         schema:
   *           type: string
   *       - in: query
   *         name: status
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
   *                         $ref: '#/components/schemas/FocusSession'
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

  private async searchFocusSessions(context: ControllerContext<SearchFocusSessionsInput>): Promise<ControllerResult<FocusSessionsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchFocusSessions(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /focus-sessions/{id}:
   *   get:
   *     tags: [Focus sessions]
   *     summary: Fetch one focus session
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
   *         description: The focus session
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/FocusSession'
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
   * /focus-sessions/{id}:
   *   patch:
   *     tags: [Focus sessions]
   *     summary: Update a focus session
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
   *             $ref: '#/components/schemas/FocusSessionChanges'
   *     responses:
   *       200:
   *         description: The updated focus session
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/FocusSession'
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
   * /focus-sessions/{id}:
   *   delete:
   *     tags: [Focus sessions]
   *     summary: Delete a focus session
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
   *         description: The focus session was deleted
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

  private async listFocusSessions(context: ControllerContext<ListFocusSessionsInput>): Promise<ControllerResult<FocusSession[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listFocusSessions(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getFocusSession(context: ControllerContext<FocusSessionIdInput>): Promise<ControllerResult<FocusSession>> {
    const existing = await findFocusSession(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createFocusSession(context: ControllerContext<FocusSessionAttributes>): Promise<ControllerResult<FocusSession>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const focusSession: FocusSession = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertFocusSession(context.db, focusSession)
    return controllerOk(focusSession)
  }

  private async updateFocusSession(context: ControllerContext<UpdateFocusSessionInput>): Promise<ControllerResult<FocusSession>> {
    const existing = await findFocusSession(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = this.clock.now()
    await updateFocusSession(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteFocusSession(context: ControllerContext<FocusSessionIdInput>): Promise<ControllerResult<FocusSession>> {
    const existing = await findFocusSession(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteFocusSession(context.db, existing.id)
    return controllerOk(existing)
  }
}
