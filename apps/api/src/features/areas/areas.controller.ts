import { preSearchAreas } from './areas.pre.js'
import { searchAreasPost } from './areas.post.js'
import { searchAreas } from './areas.repository.js'
import type { SearchAreasInput, AreasSearchResult } from './areas.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createAreaPost, deleteAreaPost, getAreaPost, listAreasPost, updateAreaPost } from './areas.post.js'
import { preCreateArea, preAreaId, preListAreas, preUpdateArea } from './areas.pre.js'
import { deleteArea, findArea, insertArea, listAreas, updateArea } from './areas.repository.js'
import type { ListAreasInput, Area, AreaAttributes, AreaIdInput, AreaList, UpdateAreaInput } from './areas.schemas.js'

function canAccess(principal: Principal | null, area: Area): principal is Principal {
  return principal !== null && (area.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Area not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     AreaInput:
 *       type: object
 *       required: [name, color, workflow, defaultSection, showBadgeCount, isInbox, isArchived, sortOrder, isEncrypted]
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 500
 *           description: "Area title in plaintext or client E2EE ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Optional area description or ciphertext"
 *         icon:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Built-in vector icon identifier"
 *         color:
 *           type: string
 *           maxLength: 32
 *           description: "Palette swatch: blue, cyan, green, lime, yellow, amber, orange, coral, pink, purple"
 *         workflow:
 *           type: string
 *           maxLength: 32
 *           description: "now_later, kanban, priority_list, plan_your_days, must_should_want, or eisenhower_matrix"
 *         defaultSection:
 *           type: string
 *           maxLength: 32
 *           description: "Default section bucket for newly created tasks in this area"
 *         wipLimit:
 *           type: [integer, 'null']
 *           minimum: 0
 *           maximum: 500
 *           description: "Optional area-level WIP limit override"
 *         showBadgeCount:
 *           type: boolean
 *           description: "Show active task count badge on the area sidebar item"
 *         isInbox:
 *           type: boolean
 *           description: "Marks this area as the default inbox triage area"
 *         isArchived:
 *           type: boolean
 *           description: "Whether the area is archived"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Display order in the left sidebar"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether human-readable fields carry client-side E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when isEncrypted is true"
 *     AreaChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 500
 *           description: "Area title in plaintext or client E2EE ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Optional area description or ciphertext"
 *         icon:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Built-in vector icon identifier"
 *         color:
 *           type: string
 *           maxLength: 32
 *           description: "Palette swatch: blue, cyan, green, lime, yellow, amber, orange, coral, pink, purple"
 *         workflow:
 *           type: string
 *           maxLength: 32
 *           description: "now_later, kanban, priority_list, plan_your_days, must_should_want, or eisenhower_matrix"
 *         defaultSection:
 *           type: string
 *           maxLength: 32
 *           description: "Default section bucket for newly created tasks in this area"
 *         wipLimit:
 *           type: [integer, 'null']
 *           minimum: 0
 *           maximum: 500
 *           description: "Optional area-level WIP limit override"
 *         showBadgeCount:
 *           type: boolean
 *           description: "Show active task count badge on the area sidebar item"
 *         isInbox:
 *           type: boolean
 *           description: "Marks this area as the default inbox triage area"
 *         isArchived:
 *           type: boolean
 *           description: "Whether the area is archived"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Display order in the left sidebar"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether human-readable fields carry client-side E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when isEncrypted is true"
 *     Area:
 *       allOf:
 *         - $ref: '#/components/schemas/AreaInput'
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
 *     AreaList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Area'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('areas')
export class AreasController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListAreasInput, Area[], AreaList> = {
    name: 'areas.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'area', action: 'read' } },
    pre: preListAreas,
    controller: (context) => this.listAreas(context),
    post: listAreasPost
  }

  private readonly getOperation: OperationDefinition<AreaIdInput, Area, Area> = {
    name: 'areas.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'area', action: 'read' } },
    pre: preAreaId,
    controller: (context) => this.getArea(context),
    post: getAreaPost
  }

  private readonly createOperation: OperationDefinition<AreaAttributes, Area, Area> = {
    name: 'areas.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'area', action: 'create' } },
    pre: preCreateArea,
    controller: (context) => this.createArea(context),
    post: createAreaPost
  }

  private readonly updateOperation: OperationDefinition<UpdateAreaInput, Area, Area> = {
    name: 'areas.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'area', action: 'update' } },
    pre: preUpdateArea,
    controller: (context) => this.updateArea(context),
    post: updateAreaPost
  }

  private readonly deleteOperation: OperationDefinition<AreaIdInput, Area, null> = {
    name: 'areas.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'area', action: 'delete' } },
    pre: preAreaId,
    controller: (context) => this.deleteArea(context),
    post: deleteAreaPost
  }

  /**
   * @openapi
   * /areas:
   *   get:
   *     tags: [Areas]
   *     summary: List areas visible to the caller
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
   *         description: A page of areas
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/AreaList'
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
   * /areas:
   *   post:
   *     tags: [Areas]
   *     summary: Create a area
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/AreaInput'
   *     responses:
   *       201:
   *         description: The created area
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Area'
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

  private readonly searchOperation: OperationDefinition<SearchAreasInput, AreasSearchResult, AreasSearchResult> = {
    name: 'areas.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'area', action: 'read' } },
    pre: preSearchAreas,
    controller: (context) => this.searchAreas(context),
    post: searchAreasPost
  }

  /**
   * @openapi
   * /areas/search:
   *   get:
   *     tags: [Areas]
   *     summary: Search areas with filtered facets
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
   *           enum: [sortOrder, name, createdAt, updatedAt]
   *           default: sortOrder
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: workflow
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
   *                         $ref: '#/components/schemas/Area'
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

  private async searchAreas(context: ControllerContext<SearchAreasInput>): Promise<ControllerResult<AreasSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchAreas(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /areas/{id}:
   *   get:
   *     tags: [Areas]
   *     summary: Fetch one area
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
   *         description: The area
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Area'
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
   * /areas/{id}:
   *   patch:
   *     tags: [Areas]
   *     summary: Update a area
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
   *             $ref: '#/components/schemas/AreaChanges'
   *     responses:
   *       200:
   *         description: The updated area
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Area'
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
   * /areas/{id}:
   *   delete:
   *     tags: [Areas]
   *     summary: Delete a area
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
   *         description: The area was deleted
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

  private async listAreas(context: ControllerContext<ListAreasInput>): Promise<ControllerResult<Area[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listAreas(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getArea(context: ControllerContext<AreaIdInput>): Promise<ControllerResult<Area>> {
    const existing = await findArea(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createArea(context: ControllerContext<AreaAttributes>): Promise<ControllerResult<Area>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const area: Area = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertArea(context.db, area)
    return controllerOk(area)
  }

  private async updateArea(context: ControllerContext<UpdateAreaInput>): Promise<ControllerResult<Area>> {
    const existing = await findArea(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateArea(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteArea(context: ControllerContext<AreaIdInput>): Promise<ControllerResult<Area>> {
    const existing = await findArea(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteArea(context.db, existing.id)
    return controllerOk(existing)
  }
}
