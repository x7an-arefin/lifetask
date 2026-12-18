import { preSearchGoals } from './goals.pre.js'
import { searchGoalsPost } from './goals.post.js'
import { searchGoals } from './goals.repository.js'
import type { SearchGoalsInput, GoalsSearchResult } from './goals.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createGoalPost, deleteGoalPost, getGoalPost, listGoalsPost, updateGoalPost } from './goals.post.js'
import { preCreateGoal, preGoalId, preListGoals, preUpdateGoal } from './goals.pre.js'
import { deleteGoal, findGoal, insertGoal, listGoals, updateGoal } from './goals.repository.js'
import type { ListGoalsInput, Goal, GoalAttributes, GoalIdInput, GoalList, UpdateGoalInput } from './goals.schemas.js'

function canAccess(principal: Principal | null, goal: Goal): principal is Principal {
  return principal !== null && (goal.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Goal not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     GoalInput:
 *       type: object
 *       required: [areaId, title, status, sortOrder, isEncrypted]
 *       properties:
 *         areaId:
 *           type: string
 *           maxLength: 36
 *           description: "Owning Area of Life UUID"
 *         title:
 *           type: string
 *           maxLength: 500
 *           description: "Goal title in plaintext or ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Rich Markdown breakdown or ciphertext"
 *         icon:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Vector icon identifier from built-in library"
 *         color:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional swatch override"
 *         dueDate:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional target milestone date in YYYY-MM-DD format"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "active, completed, or archived"
 *         completedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Completion timestamp in epoch milliseconds"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Display order within the area"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether human-readable fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     GoalChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         areaId:
 *           type: string
 *           maxLength: 36
 *           description: "Owning Area of Life UUID"
 *         title:
 *           type: string
 *           maxLength: 500
 *           description: "Goal title in plaintext or ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Rich Markdown breakdown or ciphertext"
 *         icon:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Vector icon identifier from built-in library"
 *         color:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional swatch override"
 *         dueDate:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional target milestone date in YYYY-MM-DD format"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "active, completed, or archived"
 *         completedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Completion timestamp in epoch milliseconds"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Display order within the area"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether human-readable fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     Goal:
 *       allOf:
 *         - $ref: '#/components/schemas/GoalInput'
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
 *     GoalList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Goal'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('goals')
export class GoalsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListGoalsInput, Goal[], GoalList> = {
    name: 'goals.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'goal', action: 'read' } },
    pre: preListGoals,
    controller: (context) => this.listGoals(context),
    post: listGoalsPost
  }

  private readonly getOperation: OperationDefinition<GoalIdInput, Goal, Goal> = {
    name: 'goals.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'goal', action: 'read' } },
    pre: preGoalId,
    controller: (context) => this.getGoal(context),
    post: getGoalPost
  }

  private readonly createOperation: OperationDefinition<GoalAttributes, Goal, Goal> = {
    name: 'goals.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'goal', action: 'create' } },
    pre: preCreateGoal,
    controller: (context) => this.createGoal(context),
    post: createGoalPost
  }

  private readonly updateOperation: OperationDefinition<UpdateGoalInput, Goal, Goal> = {
    name: 'goals.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'goal', action: 'update' } },
    pre: preUpdateGoal,
    controller: (context) => this.updateGoal(context),
    post: updateGoalPost
  }

  private readonly deleteOperation: OperationDefinition<GoalIdInput, Goal, null> = {
    name: 'goals.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'goal', action: 'delete' } },
    pre: preGoalId,
    controller: (context) => this.deleteGoal(context),
    post: deleteGoalPost
  }

  /**
   * @openapi
   * /goals:
   *   get:
   *     tags: [Goals]
   *     summary: List goals visible to the caller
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
   *         description: A page of goals
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/GoalList'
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
   * /goals:
   *   post:
   *     tags: [Goals]
   *     summary: Create a goal
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/GoalInput'
   *     responses:
   *       201:
   *         description: The created goal
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Goal'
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

  private readonly searchOperation: OperationDefinition<SearchGoalsInput, GoalsSearchResult, GoalsSearchResult> = {
    name: 'goals.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'goal', action: 'read' } },
    pre: preSearchGoals,
    controller: (context) => this.searchGoals(context),
    post: searchGoalsPost
  }

  /**
   * @openapi
   * /goals/search:
   *   get:
   *     tags: [Goals]
   *     summary: Search goals with filtered facets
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
   *           enum: [sortOrder, dueDate, createdAt, updatedAt]
   *           default: sortOrder
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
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
   *                         $ref: '#/components/schemas/Goal'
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

  private async searchGoals(context: ControllerContext<SearchGoalsInput>): Promise<ControllerResult<GoalsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchGoals(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /goals/{id}:
   *   get:
   *     tags: [Goals]
   *     summary: Fetch one goal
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
   *         description: The goal
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Goal'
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
   * /goals/{id}:
   *   patch:
   *     tags: [Goals]
   *     summary: Update a goal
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
   *             $ref: '#/components/schemas/GoalChanges'
   *     responses:
   *       200:
   *         description: The updated goal
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Goal'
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
   * /goals/{id}:
   *   delete:
   *     tags: [Goals]
   *     summary: Delete a goal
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
   *         description: The goal was deleted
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

  private async listGoals(context: ControllerContext<ListGoalsInput>): Promise<ControllerResult<Goal[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listGoals(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getGoal(context: ControllerContext<GoalIdInput>): Promise<ControllerResult<Goal>> {
    const existing = await findGoal(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createGoal(context: ControllerContext<GoalAttributes>): Promise<ControllerResult<Goal>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const goal: Goal = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertGoal(context.db, goal)
    return controllerOk(goal)
  }

  private async updateGoal(context: ControllerContext<UpdateGoalInput>): Promise<ControllerResult<Goal>> {
    const existing = await findGoal(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateGoal(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteGoal(context: ControllerContext<GoalIdInput>): Promise<ControllerResult<Goal>> {
    const existing = await findGoal(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteGoal(context.db, existing.id)
    return controllerOk(existing)
  }
}
