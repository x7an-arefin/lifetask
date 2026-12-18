import { preSearchCalendarEvents } from './calendar-events.pre.js'
import { searchCalendarEventsPost } from './calendar-events.post.js'
import { searchCalendarEvents } from './calendar-events.repository.js'
import type { SearchCalendarEventsInput, CalendarEventsSearchResult } from './calendar-events.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createCalendarEventPost, deleteCalendarEventPost, getCalendarEventPost, listCalendarEventsPost, updateCalendarEventPost } from './calendar-events.post.js'
import { preCreateCalendarEvent, preCalendarEventId, preListCalendarEvents, preUpdateCalendarEvent } from './calendar-events.pre.js'
import { deleteCalendarEvent, findCalendarEvent, insertCalendarEvent, listCalendarEvents, updateCalendarEvent } from './calendar-events.repository.js'
import type { ListCalendarEventsInput, CalendarEvent, CalendarEventAttributes, CalendarEventIdInput, CalendarEventList, UpdateCalendarEventInput } from './calendar-events.schemas.js'

function canAccess(principal: Principal | null, calendarEvent: CalendarEvent): principal is Principal {
  return principal !== null && (calendarEvent.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Calendar event not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     CalendarEventInput:
 *       type: object
 *       required: [connectionId, externalUid, title, eventDate, startAt, endAt, isAllDay, isEncrypted]
 *       properties:
 *         connectionId:
 *           type: string
 *           maxLength: 36
 *           description: "Calendar connection UUID"
 *         externalUid:
 *           type: string
 *           maxLength: 255
 *           description: "External calendar event UID"
 *         title:
 *           type: string
 *           maxLength: 1000
 *           description: "Event title or ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Event description or ciphertext"
 *         location:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Location or ciphertext"
 *         eventDate:
 *           type: string
 *           maxLength: 32
 *           description: "Start calendar date in YYYY-MM-DD format"
 *         startAt:
 *           type: integer
 *           minimum: 0
 *           description: "Event start timestamp in epoch ms"
 *         endAt:
 *           type: integer
 *           minimum: 0
 *           description: "Event end timestamp in epoch ms"
 *         isAllDay:
 *           type: boolean
 *           description: "Whether this is an all-day event"
 *         videoProvider:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "zoom, google_meet, microsoft_teams, or other"
 *         videoJoinUrl:
 *           type: [string, 'null']
 *           maxLength: 1000
 *           description: "Detected one-click video conference URL"
 *         meetingNoteId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Linked encrypted Note UUID spawned from this event"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether event text fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     CalendarEventChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         connectionId:
 *           type: string
 *           maxLength: 36
 *           description: "Calendar connection UUID"
 *         externalUid:
 *           type: string
 *           maxLength: 255
 *           description: "External calendar event UID"
 *         title:
 *           type: string
 *           maxLength: 1000
 *           description: "Event title or ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Event description or ciphertext"
 *         location:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Location or ciphertext"
 *         eventDate:
 *           type: string
 *           maxLength: 32
 *           description: "Start calendar date in YYYY-MM-DD format"
 *         startAt:
 *           type: integer
 *           minimum: 0
 *           description: "Event start timestamp in epoch ms"
 *         endAt:
 *           type: integer
 *           minimum: 0
 *           description: "Event end timestamp in epoch ms"
 *         isAllDay:
 *           type: boolean
 *           description: "Whether this is an all-day event"
 *         videoProvider:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "zoom, google_meet, microsoft_teams, or other"
 *         videoJoinUrl:
 *           type: [string, 'null']
 *           maxLength: 1000
 *           description: "Detected one-click video conference URL"
 *         meetingNoteId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Linked encrypted Note UUID spawned from this event"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether event text fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     CalendarEvent:
 *       allOf:
 *         - $ref: '#/components/schemas/CalendarEventInput'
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
 *     CalendarEventList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/CalendarEvent'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('calendar-events')
export class CalendarEventsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListCalendarEventsInput, CalendarEvent[], CalendarEventList> = {
    name: 'calendar-events.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'calendarEvent', action: 'read' } },
    pre: preListCalendarEvents,
    controller: (context) => this.listCalendarEvents(context),
    post: listCalendarEventsPost
  }

  private readonly getOperation: OperationDefinition<CalendarEventIdInput, CalendarEvent, CalendarEvent> = {
    name: 'calendar-events.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'calendarEvent', action: 'read' } },
    pre: preCalendarEventId,
    controller: (context) => this.getCalendarEvent(context),
    post: getCalendarEventPost
  }

  private readonly createOperation: OperationDefinition<CalendarEventAttributes, CalendarEvent, CalendarEvent> = {
    name: 'calendar-events.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'calendarEvent', action: 'create' } },
    pre: preCreateCalendarEvent,
    controller: (context) => this.createCalendarEvent(context),
    post: createCalendarEventPost
  }

  private readonly updateOperation: OperationDefinition<UpdateCalendarEventInput, CalendarEvent, CalendarEvent> = {
    name: 'calendar-events.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'calendarEvent', action: 'update' } },
    pre: preUpdateCalendarEvent,
    controller: (context) => this.updateCalendarEvent(context),
    post: updateCalendarEventPost
  }

  private readonly deleteOperation: OperationDefinition<CalendarEventIdInput, CalendarEvent, null> = {
    name: 'calendar-events.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'calendarEvent', action: 'delete' } },
    pre: preCalendarEventId,
    controller: (context) => this.deleteCalendarEvent(context),
    post: deleteCalendarEventPost
  }

  /**
   * @openapi
   * /calendar-events:
   *   get:
   *     tags: [Calendar events]
   *     summary: List calendar events visible to the caller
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
   *         description: A page of calendar events
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/CalendarEventList'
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
   * /calendar-events:
   *   post:
   *     tags: [Calendar events]
   *     summary: Create a calendar event
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CalendarEventInput'
   *     responses:
   *       201:
   *         description: The created calendar event
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/CalendarEvent'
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

  private readonly searchOperation: OperationDefinition<SearchCalendarEventsInput, CalendarEventsSearchResult, CalendarEventsSearchResult> = {
    name: 'calendar-events.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'calendarEvent', action: 'read' } },
    pre: preSearchCalendarEvents,
    controller: (context) => this.searchCalendarEvents(context),
    post: searchCalendarEventsPost
  }

  /**
   * @openapi
   * /calendar-events/search:
   *   get:
   *     tags: [Calendar events]
   *     summary: Search calendar events with filtered facets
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
   *           enum: [startAt, endAt, eventDate, createdAt]
   *           default: startAt
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: connectionId
   *         schema:
   *           type: string
   *       - in: query
   *         name: eventDate
   *         schema:
   *           type: string
   *       - in: query
   *         name: videoProvider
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
   *                         $ref: '#/components/schemas/CalendarEvent'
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

  private async searchCalendarEvents(context: ControllerContext<SearchCalendarEventsInput>): Promise<ControllerResult<CalendarEventsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchCalendarEvents(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /calendar-events/{id}:
   *   get:
   *     tags: [Calendar events]
   *     summary: Fetch one calendar event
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
   *         description: The calendar event
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/CalendarEvent'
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
   * /calendar-events/{id}:
   *   patch:
   *     tags: [Calendar events]
   *     summary: Update a calendar event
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
   *             $ref: '#/components/schemas/CalendarEventChanges'
   *     responses:
   *       200:
   *         description: The updated calendar event
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/CalendarEvent'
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
   * /calendar-events/{id}:
   *   delete:
   *     tags: [Calendar events]
   *     summary: Delete a calendar event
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
   *         description: The calendar event was deleted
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

  private async listCalendarEvents(context: ControllerContext<ListCalendarEventsInput>): Promise<ControllerResult<CalendarEvent[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listCalendarEvents(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getCalendarEvent(context: ControllerContext<CalendarEventIdInput>): Promise<ControllerResult<CalendarEvent>> {
    const existing = await findCalendarEvent(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createCalendarEvent(context: ControllerContext<CalendarEventAttributes>): Promise<ControllerResult<CalendarEvent>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const calendarEvent: CalendarEvent = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertCalendarEvent(context.db, calendarEvent)
    return controllerOk(calendarEvent)
  }

  private async updateCalendarEvent(context: ControllerContext<UpdateCalendarEventInput>): Promise<ControllerResult<CalendarEvent>> {
    const existing = await findCalendarEvent(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateCalendarEvent(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteCalendarEvent(context: ControllerContext<CalendarEventIdInput>): Promise<ControllerResult<CalendarEvent>> {
    const existing = await findCalendarEvent(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteCalendarEvent(context.db, existing.id)
    return controllerOk(existing)
  }
}
