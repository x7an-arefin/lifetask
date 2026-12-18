import { preSearchHabits } from './habits.pre.js'
import { searchHabitsPost } from './habits.post.js'
import { searchHabits } from './habits.repository.js'
import type { SearchHabitsInput, HabitsSearchResult } from './habits.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createHabitPost, deleteHabitPost, getHabitPost, listHabitsPost, updateHabitPost } from './habits.post.js'
import { preCreateHabit, preHabitId, preListHabits, preUpdateHabit } from './habits.pre.js'
import { deleteHabit, findHabit, insertHabit, listHabits, updateHabit } from './habits.repository.js'
import type { ListHabitsInput, Habit, HabitAttributes, HabitIdInput, HabitList, UpdateHabitInput } from './habits.schemas.js'

function canAccess(principal: Principal | null, habit: Habit): principal is Principal {
  return principal !== null && (habit.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Habit not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     HabitInput:
 *       type: object
 *       required: [name, color, period, trackingMode, targetCount, polarity, daysOfWeek, currentStreak, recordStreak, isArchived, sortOrder, isEncrypted]
 *       properties:
 *         groupId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional Habit Group UUID; null renders under OTHER"
 *         name:
 *           type: string
 *           maxLength: 500
 *           description: "Habit name in plaintext or ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Optional habit notes or ciphertext"
 *         color:
 *           type: string
 *           maxLength: 32
 *           description: "10-swatch personalization color"
 *         period:
 *           type: string
 *           maxLength: 32
 *           description: "day for daily habits or week for weekly flexible habits"
 *         trackingMode:
 *           type: string
 *           maxLength: 32
 *           description: "once for binary check-off or many_times for counter tracking"
 *         targetCount:
 *           type: integer
 *           minimum: 1
 *           maximum: 1000
 *           description: "Target completions per period"
 *         polarity:
 *           type: string
 *           maxLength: 32
 *           description: "positive habit to build or bad habit to reduce"
 *         daysOfWeek:
 *           type: string
 *           maxLength: 64
 *           description: "Comma-separated active days: mon,tue,wed,thu,fri,sat,sun"
 *         scheduledTime:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional HH:mm time for auto calendar blocking and Next Habit ordering"
 *         timeNeededMinutes:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 480
 *           description: "Optional estimated minutes required per session"
 *         reminderTimesJson:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "JSON array of HH:mm reminder times"
 *         currentStreak:
 *           type: integer
 *           minimum: 0
 *           description: "Current consecutive completed period streak"
 *         recordStreak:
 *           type: integer
 *           minimum: 0
 *           description: "All-time personal best streak"
 *         isArchived:
 *           type: boolean
 *           description: "Whether the habit is archived"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Display order within the group"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether name and description are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     HabitChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         groupId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional Habit Group UUID; null renders under OTHER"
 *         name:
 *           type: string
 *           maxLength: 500
 *           description: "Habit name in plaintext or ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Optional habit notes or ciphertext"
 *         color:
 *           type: string
 *           maxLength: 32
 *           description: "10-swatch personalization color"
 *         period:
 *           type: string
 *           maxLength: 32
 *           description: "day for daily habits or week for weekly flexible habits"
 *         trackingMode:
 *           type: string
 *           maxLength: 32
 *           description: "once for binary check-off or many_times for counter tracking"
 *         targetCount:
 *           type: integer
 *           minimum: 1
 *           maximum: 1000
 *           description: "Target completions per period"
 *         polarity:
 *           type: string
 *           maxLength: 32
 *           description: "positive habit to build or bad habit to reduce"
 *         daysOfWeek:
 *           type: string
 *           maxLength: 64
 *           description: "Comma-separated active days: mon,tue,wed,thu,fri,sat,sun"
 *         scheduledTime:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional HH:mm time for auto calendar blocking and Next Habit ordering"
 *         timeNeededMinutes:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 480
 *           description: "Optional estimated minutes required per session"
 *         reminderTimesJson:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "JSON array of HH:mm reminder times"
 *         currentStreak:
 *           type: integer
 *           minimum: 0
 *           description: "Current consecutive completed period streak"
 *         recordStreak:
 *           type: integer
 *           minimum: 0
 *           description: "All-time personal best streak"
 *         isArchived:
 *           type: boolean
 *           description: "Whether the habit is archived"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Display order within the group"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether name and description are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     Habit:
 *       allOf:
 *         - $ref: '#/components/schemas/HabitInput'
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
 *     HabitList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Habit'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('habits')
export class HabitsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListHabitsInput, Habit[], HabitList> = {
    name: 'habits.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habit', action: 'read' } },
    pre: preListHabits,
    controller: (context) => this.listHabits(context),
    post: listHabitsPost
  }

  private readonly getOperation: OperationDefinition<HabitIdInput, Habit, Habit> = {
    name: 'habits.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habit', action: 'read' } },
    pre: preHabitId,
    controller: (context) => this.getHabit(context),
    post: getHabitPost
  }

  private readonly createOperation: OperationDefinition<HabitAttributes, Habit, Habit> = {
    name: 'habits.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habit', action: 'create' } },
    pre: preCreateHabit,
    controller: (context) => this.createHabit(context),
    post: createHabitPost
  }

  private readonly updateOperation: OperationDefinition<UpdateHabitInput, Habit, Habit> = {
    name: 'habits.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habit', action: 'update' } },
    pre: preUpdateHabit,
    controller: (context) => this.updateHabit(context),
    post: updateHabitPost
  }

  private readonly deleteOperation: OperationDefinition<HabitIdInput, Habit, null> = {
    name: 'habits.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habit', action: 'delete' } },
    pre: preHabitId,
    controller: (context) => this.deleteHabit(context),
    post: deleteHabitPost
  }

  /**
   * @openapi
   * /habits:
   *   get:
   *     tags: [Habits]
   *     summary: List habits visible to the caller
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
   *         description: A page of habits
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitList'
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
   * /habits:
   *   post:
   *     tags: [Habits]
   *     summary: Create a habit
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/HabitInput'
   *     responses:
   *       201:
   *         description: The created habit
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Habit'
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

  private readonly searchOperation: OperationDefinition<SearchHabitsInput, HabitsSearchResult, HabitsSearchResult> = {
    name: 'habits.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habit', action: 'read' } },
    pre: preSearchHabits,
    controller: (context) => this.searchHabits(context),
    post: searchHabitsPost
  }

  /**
   * @openapi
   * /habits/search:
   *   get:
   *     tags: [Habits]
   *     summary: Search habits with filtered facets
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
   *           enum: [sortOrder, currentStreak, recordStreak, createdAt, updatedAt]
   *           default: sortOrder
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: groupId
   *         schema:
   *           type: string
   *       - in: query
   *         name: period
   *         schema:
   *           type: string
   *       - in: query
   *         name: trackingMode
   *         schema:
   *           type: string
   *       - in: query
   *         name: polarity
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
   *                         $ref: '#/components/schemas/Habit'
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

  private async searchHabits(context: ControllerContext<SearchHabitsInput>): Promise<ControllerResult<HabitsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchHabits(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /habits/{id}:
   *   get:
   *     tags: [Habits]
   *     summary: Fetch one habit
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
   *         description: The habit
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Habit'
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
   * /habits/{id}:
   *   patch:
   *     tags: [Habits]
   *     summary: Update a habit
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
   *             $ref: '#/components/schemas/HabitChanges'
   *     responses:
   *       200:
   *         description: The updated habit
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Habit'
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
   * /habits/{id}:
   *   delete:
   *     tags: [Habits]
   *     summary: Delete a habit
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
   *         description: The habit was deleted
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

  private async listHabits(context: ControllerContext<ListHabitsInput>): Promise<ControllerResult<Habit[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listHabits(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getHabit(context: ControllerContext<HabitIdInput>): Promise<ControllerResult<Habit>> {
    const existing = await findHabit(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createHabit(context: ControllerContext<HabitAttributes>): Promise<ControllerResult<Habit>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const habit: Habit = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertHabit(context.db, habit)
    return controllerOk(habit)
  }

  private async updateHabit(context: ControllerContext<UpdateHabitInput>): Promise<ControllerResult<Habit>> {
    const existing = await findHabit(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateHabit(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteHabit(context: ControllerContext<HabitIdInput>): Promise<ControllerResult<Habit>> {
    const existing = await findHabit(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteHabit(context.db, existing.id)
    return controllerOk(existing)
  }
}
