import { preSearchHabitGroups } from './habit-groups.pre.js'
import { searchHabitGroupsPost } from './habit-groups.post.js'
import { searchHabitGroups } from './habit-groups.repository.js'
import type { SearchHabitGroupsInput, HabitGroupsSearchResult } from './habit-groups.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createHabitGroupPost, deleteHabitGroupPost, getHabitGroupPost, listHabitGroupsPost, updateHabitGroupPost } from './habit-groups.post.js'
import { preCreateHabitGroup, preHabitGroupId, preListHabitGroups, preUpdateHabitGroup } from './habit-groups.pre.js'
import { deleteHabitGroup, findHabitGroup, insertHabitGroup, listHabitGroups, updateHabitGroup } from './habit-groups.repository.js'
import type { ListHabitGroupsInput, HabitGroup, HabitGroupAttributes, HabitGroupIdInput, HabitGroupList, UpdateHabitGroupInput } from './habit-groups.schemas.js'

function canAccess(principal: Principal | null, habitGroup: HabitGroup): principal is Principal {
  return principal !== null && (habitGroup.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Habit group not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     HabitGroupInput:
 *       type: object
 *       required: [name, isCollapsed, sortOrder, isEncrypted]
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 255
 *           description: "Routine group heading such as Healthy Lifestyle or Evening Routine"
 *         color:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional swatch color"
 *         isCollapsed:
 *           type: boolean
 *           description: "Whether the group is collapsed in the habit matrix"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Display order of the group"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether name is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     HabitGroupChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 255
 *           description: "Routine group heading such as Healthy Lifestyle or Evening Routine"
 *         color:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional swatch color"
 *         isCollapsed:
 *           type: boolean
 *           description: "Whether the group is collapsed in the habit matrix"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Display order of the group"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether name is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     HabitGroup:
 *       allOf:
 *         - $ref: '#/components/schemas/HabitGroupInput'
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
 *     HabitGroupList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/HabitGroup'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('habit-groups')
export class HabitGroupsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListHabitGroupsInput, HabitGroup[], HabitGroupList> = {
    name: 'habit-groups.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habitGroup', action: 'read' } },
    pre: preListHabitGroups,
    controller: (context) => this.listHabitGroups(context),
    post: listHabitGroupsPost
  }

  private readonly getOperation: OperationDefinition<HabitGroupIdInput, HabitGroup, HabitGroup> = {
    name: 'habit-groups.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habitGroup', action: 'read' } },
    pre: preHabitGroupId,
    controller: (context) => this.getHabitGroup(context),
    post: getHabitGroupPost
  }

  private readonly createOperation: OperationDefinition<HabitGroupAttributes, HabitGroup, HabitGroup> = {
    name: 'habit-groups.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habitGroup', action: 'create' } },
    pre: preCreateHabitGroup,
    controller: (context) => this.createHabitGroup(context),
    post: createHabitGroupPost
  }

  private readonly updateOperation: OperationDefinition<UpdateHabitGroupInput, HabitGroup, HabitGroup> = {
    name: 'habit-groups.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habitGroup', action: 'update' } },
    pre: preUpdateHabitGroup,
    controller: (context) => this.updateHabitGroup(context),
    post: updateHabitGroupPost
  }

  private readonly deleteOperation: OperationDefinition<HabitGroupIdInput, HabitGroup, null> = {
    name: 'habit-groups.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'habitGroup', action: 'delete' } },
    pre: preHabitGroupId,
    controller: (context) => this.deleteHabitGroup(context),
    post: deleteHabitGroupPost
  }

  /**
   * @openapi
   * /habit-groups:
   *   get:
   *     tags: [Habit groups]
   *     summary: List habit groups visible to the caller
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
   *         description: A page of habit groups
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitGroupList'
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
   * /habit-groups:
   *   post:
   *     tags: [Habit groups]
   *     summary: Create a habit group
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/HabitGroupInput'
   *     responses:
   *       201:
   *         description: The created habit group
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitGroup'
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

  private readonly searchOperation: OperationDefinition<SearchHabitGroupsInput, HabitGroupsSearchResult, HabitGroupsSearchResult> = {
    name: 'habit-groups.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'habitGroup', action: 'read' } },
    pre: preSearchHabitGroups,
    controller: (context) => this.searchHabitGroups(context),
    post: searchHabitGroupsPost
  }

  /**
   * @openapi
   * /habit-groups/search:
   *   get:
   *     tags: [Habit groups]
   *     summary: Search habit groups with filtered facets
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
   *           enum: [sortOrder, name, createdAt]
   *           default: sortOrder
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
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
   *                         $ref: '#/components/schemas/HabitGroup'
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

  private async searchHabitGroups(context: ControllerContext<SearchHabitGroupsInput>): Promise<ControllerResult<HabitGroupsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchHabitGroups(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /habit-groups/{id}:
   *   get:
   *     tags: [Habit groups]
   *     summary: Fetch one habit group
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
   *         description: The habit group
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitGroup'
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
   * /habit-groups/{id}:
   *   patch:
   *     tags: [Habit groups]
   *     summary: Update a habit group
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
   *             $ref: '#/components/schemas/HabitGroupChanges'
   *     responses:
   *       200:
   *         description: The updated habit group
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/HabitGroup'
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
   * /habit-groups/{id}:
   *   delete:
   *     tags: [Habit groups]
   *     summary: Delete a habit group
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
   *         description: The habit group was deleted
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

  private async listHabitGroups(context: ControllerContext<ListHabitGroupsInput>): Promise<ControllerResult<HabitGroup[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listHabitGroups(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getHabitGroup(context: ControllerContext<HabitGroupIdInput>): Promise<ControllerResult<HabitGroup>> {
    const existing = await findHabitGroup(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createHabitGroup(context: ControllerContext<HabitGroupAttributes>): Promise<ControllerResult<HabitGroup>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const habitGroup: HabitGroup = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertHabitGroup(context.db, habitGroup)
    return controllerOk(habitGroup)
  }

  private async updateHabitGroup(context: ControllerContext<UpdateHabitGroupInput>): Promise<ControllerResult<HabitGroup>> {
    const existing = await findHabitGroup(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateHabitGroup(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteHabitGroup(context: ControllerContext<HabitGroupIdInput>): Promise<ControllerResult<HabitGroup>> {
    const existing = await findHabitGroup(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteHabitGroup(context.db, existing.id)
    return controllerOk(existing)
  }
}
