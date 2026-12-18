import { preSearchCalendarConnections } from './calendar-connections.pre.js'
import { searchCalendarConnectionsPost } from './calendar-connections.post.js'
import { searchCalendarConnections } from './calendar-connections.repository.js'
import type { SearchCalendarConnectionsInput, CalendarConnectionsSearchResult } from './calendar-connections.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createCalendarConnectionPost, deleteCalendarConnectionPost, getCalendarConnectionPost, listCalendarConnectionsPost, updateCalendarConnectionPost } from './calendar-connections.post.js'
import { preCreateCalendarConnection, preCalendarConnectionId, preListCalendarConnections, preUpdateCalendarConnection } from './calendar-connections.pre.js'
import { deleteCalendarConnection, findCalendarConnection, insertCalendarConnection, listCalendarConnections, updateCalendarConnection } from './calendar-connections.repository.js'
import type { ListCalendarConnectionsInput, CalendarConnection, CalendarConnectionAttributes, CalendarConnectionIdInput, CalendarConnectionList, UpdateCalendarConnectionInput } from './calendar-connections.schemas.js'

function canAccess(principal: Principal | null, calendarConnection: CalendarConnection): principal is Principal {
  return principal !== null && (calendarConnection.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Calendar connection not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     CalendarConnectionInput:
 *       type: object
 *       required: [provider, displayName, color, syncMode, readOnly, isEnabled, isEncrypted]
 *       properties:
 *         provider:
 *           type: string
 *           maxLength: 32
 *           description: "caldav, ics, google, outlook, icloud, proton, fastmail, or facebook"
 *         displayName:
 *           type: string
 *           maxLength: 255
 *           description: "Calendar label in plaintext or ciphertext"
 *         encryptedCredentials:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Client-side E2EE OAuth token, CalDAV secret, or feed URL"
 *         calendarUrl:
 *           type: [string, 'null']
 *           maxLength: 1000
 *           description: "Published ICS or CalDAV endpoint URL"
 *         color:
 *           type: string
 *           maxLength: 32
 *           description: "Timeline display color swatch"
 *         syncMode:
 *           type: string
 *           maxLength: 32
 *           description: "client_direct, native_sdk, or server_relay"
 *         readOnly:
 *           type: boolean
 *           description: "Always true for read-only external calendar architecture"
 *         isEnabled:
 *           type: boolean
 *           description: "Whether events from this calendar are displayed"
 *         lastSyncedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Last sync timestamp in epoch ms"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether credentials and labels are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     CalendarConnectionChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         provider:
 *           type: string
 *           maxLength: 32
 *           description: "caldav, ics, google, outlook, icloud, proton, fastmail, or facebook"
 *         displayName:
 *           type: string
 *           maxLength: 255
 *           description: "Calendar label in plaintext or ciphertext"
 *         encryptedCredentials:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Client-side E2EE OAuth token, CalDAV secret, or feed URL"
 *         calendarUrl:
 *           type: [string, 'null']
 *           maxLength: 1000
 *           description: "Published ICS or CalDAV endpoint URL"
 *         color:
 *           type: string
 *           maxLength: 32
 *           description: "Timeline display color swatch"
 *         syncMode:
 *           type: string
 *           maxLength: 32
 *           description: "client_direct, native_sdk, or server_relay"
 *         readOnly:
 *           type: boolean
 *           description: "Always true for read-only external calendar architecture"
 *         isEnabled:
 *           type: boolean
 *           description: "Whether events from this calendar are displayed"
 *         lastSyncedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Last sync timestamp in epoch ms"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether credentials and labels are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     CalendarConnection:
 *       allOf:
 *         - $ref: '#/components/schemas/CalendarConnectionInput'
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
 *     CalendarConnectionList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/CalendarConnection'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('calendar-connections')
export class CalendarConnectionsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListCalendarConnectionsInput, CalendarConnection[], CalendarConnectionList> = {
    name: 'calendar-connections.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'calendarConnection', action: 'read' } },
    pre: preListCalendarConnections,
    controller: (context) => this.listCalendarConnections(context),
    post: listCalendarConnectionsPost
  }

  private readonly getOperation: OperationDefinition<CalendarConnectionIdInput, CalendarConnection, CalendarConnection> = {
    name: 'calendar-connections.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'calendarConnection', action: 'read' } },
    pre: preCalendarConnectionId,
    controller: (context) => this.getCalendarConnection(context),
    post: getCalendarConnectionPost
  }

  private readonly createOperation: OperationDefinition<CalendarConnectionAttributes, CalendarConnection, CalendarConnection> = {
    name: 'calendar-connections.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'calendarConnection', action: 'create' } },
    pre: preCreateCalendarConnection,
    controller: (context) => this.createCalendarConnection(context),
    post: createCalendarConnectionPost
  }

  private readonly updateOperation: OperationDefinition<UpdateCalendarConnectionInput, CalendarConnection, CalendarConnection> = {
    name: 'calendar-connections.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'calendarConnection', action: 'update' } },
    pre: preUpdateCalendarConnection,
    controller: (context) => this.updateCalendarConnection(context),
    post: updateCalendarConnectionPost
  }

  private readonly deleteOperation: OperationDefinition<CalendarConnectionIdInput, CalendarConnection, null> = {
    name: 'calendar-connections.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'calendarConnection', action: 'delete' } },
    pre: preCalendarConnectionId,
    controller: (context) => this.deleteCalendarConnection(context),
    post: deleteCalendarConnectionPost
  }

  /**
   * @openapi
   * /calendar-connections:
   *   get:
   *     tags: [Calendar connections]
   *     summary: List calendar connections visible to the caller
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
   *         description: A page of calendar connections
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/CalendarConnectionList'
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
   * /calendar-connections:
   *   post:
   *     tags: [Calendar connections]
   *     summary: Create a calendar connection
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CalendarConnectionInput'
   *     responses:
   *       201:
   *         description: The created calendar connection
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/CalendarConnection'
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

  private readonly searchOperation: OperationDefinition<SearchCalendarConnectionsInput, CalendarConnectionsSearchResult, CalendarConnectionsSearchResult> = {
    name: 'calendar-connections.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'calendarConnection', action: 'read' } },
    pre: preSearchCalendarConnections,
    controller: (context) => this.searchCalendarConnections(context),
    post: searchCalendarConnectionsPost
  }

  /**
   * @openapi
   * /calendar-connections/search:
   *   get:
   *     tags: [Calendar connections]
   *     summary: Search calendar connections with filtered facets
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
   *           enum: [lastSyncedAt, createdAt, updatedAt]
   *           default: lastSyncedAt
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: provider
   *         schema:
   *           type: string
   *       - in: query
   *         name: syncMode
   *         schema:
   *           type: string
   *       - in: query
   *         name: color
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
   *                         $ref: '#/components/schemas/CalendarConnection'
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

  private async searchCalendarConnections(context: ControllerContext<SearchCalendarConnectionsInput>): Promise<ControllerResult<CalendarConnectionsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchCalendarConnections(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /calendar-connections/{id}:
   *   get:
   *     tags: [Calendar connections]
   *     summary: Fetch one calendar connection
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
   *         description: The calendar connection
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/CalendarConnection'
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
   * /calendar-connections/{id}:
   *   patch:
   *     tags: [Calendar connections]
   *     summary: Update a calendar connection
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
   *             $ref: '#/components/schemas/CalendarConnectionChanges'
   *     responses:
   *       200:
   *         description: The updated calendar connection
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/CalendarConnection'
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
   * /calendar-connections/{id}:
   *   delete:
   *     tags: [Calendar connections]
   *     summary: Delete a calendar connection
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
   *         description: The calendar connection was deleted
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

  private async listCalendarConnections(context: ControllerContext<ListCalendarConnectionsInput>): Promise<ControllerResult<CalendarConnection[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listCalendarConnections(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getCalendarConnection(context: ControllerContext<CalendarConnectionIdInput>): Promise<ControllerResult<CalendarConnection>> {
    const existing = await findCalendarConnection(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createCalendarConnection(context: ControllerContext<CalendarConnectionAttributes>): Promise<ControllerResult<CalendarConnection>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const calendarConnection: CalendarConnection = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertCalendarConnection(context.db, calendarConnection)
    return controllerOk(calendarConnection)
  }

  private async updateCalendarConnection(context: ControllerContext<UpdateCalendarConnectionInput>): Promise<ControllerResult<CalendarConnection>> {
    const existing = await findCalendarConnection(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateCalendarConnection(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteCalendarConnection(context: ControllerContext<CalendarConnectionIdInput>): Promise<ControllerResult<CalendarConnection>> {
    const existing = await findCalendarConnection(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteCalendarConnection(context.db, existing.id)
    return controllerOk(existing)
  }
}
