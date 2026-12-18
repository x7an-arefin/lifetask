import { preSearchWellbeingCheckins } from './wellbeing-checkins.pre.js'
import { searchWellbeingCheckinsPost } from './wellbeing-checkins.post.js'
import { searchWellbeingCheckins } from './wellbeing-checkins.repository.js'
import type { SearchWellbeingCheckinsInput, WellbeingCheckinsSearchResult } from './wellbeing-checkins.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createWellbeingCheckinPost, deleteWellbeingCheckinPost, getWellbeingCheckinPost, listWellbeingCheckinsPost, updateWellbeingCheckinPost } from './wellbeing-checkins.post.js'
import { preCreateWellbeingCheckin, preWellbeingCheckinId, preListWellbeingCheckins, preUpdateWellbeingCheckin } from './wellbeing-checkins.pre.js'
import { deleteWellbeingCheckin, findWellbeingCheckin, insertWellbeingCheckin, listWellbeingCheckins, updateWellbeingCheckin } from './wellbeing-checkins.repository.js'
import type { ListWellbeingCheckinsInput, WellbeingCheckin, WellbeingCheckinAttributes, WellbeingCheckinIdInput, WellbeingCheckinList, UpdateWellbeingCheckinInput } from './wellbeing-checkins.schemas.js'

function canAccess(principal: Principal | null, wellbeingCheckin: WellbeingCheckin): principal is Principal {
  return principal !== null && (wellbeingCheckin.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Wellbeing checkin not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     WellbeingCheckinInput:
 *       type: object
 *       required: [checkinDate, isEncrypted]
 *       properties:
 *         checkinDate:
 *           type: string
 *           maxLength: 32
 *           description: "Daily snapshot date in YYYY-MM-DD format"
 *         moodScore:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 5
 *           description: "Overall mood rating from 1 to 5"
 *         energyScore:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 5
 *           description: "Energy level rating from 1 to 5"
 *         stressScore:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 5
 *           description: "Overwhelm or stress rating from 1 to 5"
 *         emotionsJson:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "JSON array of selected emotion preset slugs or ciphertext"
 *         note:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Optional brief daily reflection or ciphertext"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether note and emotions are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     WellbeingCheckinChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         checkinDate:
 *           type: string
 *           maxLength: 32
 *           description: "Daily snapshot date in YYYY-MM-DD format"
 *         moodScore:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 5
 *           description: "Overall mood rating from 1 to 5"
 *         energyScore:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 5
 *           description: "Energy level rating from 1 to 5"
 *         stressScore:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 5
 *           description: "Overwhelm or stress rating from 1 to 5"
 *         emotionsJson:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "JSON array of selected emotion preset slugs or ciphertext"
 *         note:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Optional brief daily reflection or ciphertext"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether note and emotions are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     WellbeingCheckin:
 *       allOf:
 *         - $ref: '#/components/schemas/WellbeingCheckinInput'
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
 *     WellbeingCheckinList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/WellbeingCheckin'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('wellbeing-checkins')
export class WellbeingCheckinsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListWellbeingCheckinsInput, WellbeingCheckin[], WellbeingCheckinList> = {
    name: 'wellbeing-checkins.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'wellbeingCheckin', action: 'read' } },
    pre: preListWellbeingCheckins,
    controller: (context) => this.listWellbeingCheckins(context),
    post: listWellbeingCheckinsPost
  }

  private readonly getOperation: OperationDefinition<WellbeingCheckinIdInput, WellbeingCheckin, WellbeingCheckin> = {
    name: 'wellbeing-checkins.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'wellbeingCheckin', action: 'read' } },
    pre: preWellbeingCheckinId,
    controller: (context) => this.getWellbeingCheckin(context),
    post: getWellbeingCheckinPost
  }

  private readonly createOperation: OperationDefinition<WellbeingCheckinAttributes, WellbeingCheckin, WellbeingCheckin> = {
    name: 'wellbeing-checkins.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'wellbeingCheckin', action: 'create' } },
    pre: preCreateWellbeingCheckin,
    controller: (context) => this.createWellbeingCheckin(context),
    post: createWellbeingCheckinPost
  }

  private readonly updateOperation: OperationDefinition<UpdateWellbeingCheckinInput, WellbeingCheckin, WellbeingCheckin> = {
    name: 'wellbeing-checkins.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'wellbeingCheckin', action: 'update' } },
    pre: preUpdateWellbeingCheckin,
    controller: (context) => this.updateWellbeingCheckin(context),
    post: updateWellbeingCheckinPost
  }

  private readonly deleteOperation: OperationDefinition<WellbeingCheckinIdInput, WellbeingCheckin, null> = {
    name: 'wellbeing-checkins.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'wellbeingCheckin', action: 'delete' } },
    pre: preWellbeingCheckinId,
    controller: (context) => this.deleteWellbeingCheckin(context),
    post: deleteWellbeingCheckinPost
  }

  /**
   * @openapi
   * /wellbeing-checkins:
   *   get:
   *     tags: [Wellbeing checkins]
   *     summary: List wellbeing checkins visible to the caller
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
   *         description: A page of wellbeing checkins
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/WellbeingCheckinList'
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
   * /wellbeing-checkins:
   *   post:
   *     tags: [Wellbeing checkins]
   *     summary: Create a wellbeing checkin
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/WellbeingCheckinInput'
   *     responses:
   *       201:
   *         description: The created wellbeing checkin
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/WellbeingCheckin'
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

  private readonly searchOperation: OperationDefinition<SearchWellbeingCheckinsInput, WellbeingCheckinsSearchResult, WellbeingCheckinsSearchResult> = {
    name: 'wellbeing-checkins.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'wellbeingCheckin', action: 'read' } },
    pre: preSearchWellbeingCheckins,
    controller: (context) => this.searchWellbeingCheckins(context),
    post: searchWellbeingCheckinsPost
  }

  /**
   * @openapi
   * /wellbeing-checkins/search:
   *   get:
   *     tags: [Wellbeing checkins]
   *     summary: Search wellbeing checkins with filtered facets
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
   *           enum: [checkinDate, moodScore, energyScore, stressScore, createdAt, updatedAt]
   *           default: checkinDate
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: checkinDate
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
   *                         $ref: '#/components/schemas/WellbeingCheckin'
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

  private async searchWellbeingCheckins(context: ControllerContext<SearchWellbeingCheckinsInput>): Promise<ControllerResult<WellbeingCheckinsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchWellbeingCheckins(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /wellbeing-checkins/{id}:
   *   get:
   *     tags: [Wellbeing checkins]
   *     summary: Fetch one wellbeing checkin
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
   *         description: The wellbeing checkin
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/WellbeingCheckin'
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
   * /wellbeing-checkins/{id}:
   *   patch:
   *     tags: [Wellbeing checkins]
   *     summary: Update a wellbeing checkin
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
   *             $ref: '#/components/schemas/WellbeingCheckinChanges'
   *     responses:
   *       200:
   *         description: The updated wellbeing checkin
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/WellbeingCheckin'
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
   * /wellbeing-checkins/{id}:
   *   delete:
   *     tags: [Wellbeing checkins]
   *     summary: Delete a wellbeing checkin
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
   *         description: The wellbeing checkin was deleted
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

  private async listWellbeingCheckins(context: ControllerContext<ListWellbeingCheckinsInput>): Promise<ControllerResult<WellbeingCheckin[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listWellbeingCheckins(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getWellbeingCheckin(context: ControllerContext<WellbeingCheckinIdInput>): Promise<ControllerResult<WellbeingCheckin>> {
    const existing = await findWellbeingCheckin(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createWellbeingCheckin(context: ControllerContext<WellbeingCheckinAttributes>): Promise<ControllerResult<WellbeingCheckin>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const wellbeingCheckin: WellbeingCheckin = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertWellbeingCheckin(context.db, wellbeingCheckin)
    return controllerOk(wellbeingCheckin)
  }

  private async updateWellbeingCheckin(context: ControllerContext<UpdateWellbeingCheckinInput>): Promise<ControllerResult<WellbeingCheckin>> {
    const existing = await findWellbeingCheckin(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateWellbeingCheckin(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteWellbeingCheckin(context: ControllerContext<WellbeingCheckinIdInput>): Promise<ControllerResult<WellbeingCheckin>> {
    const existing = await findWellbeingCheckin(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteWellbeingCheckin(context.db, existing.id)
    return controllerOk(existing)
  }
}
