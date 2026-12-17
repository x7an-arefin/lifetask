import { preSearchEmotionPresets } from './emotion-presets.pre.js'
import { searchEmotionPresetsPost } from './emotion-presets.post.js'
import { searchEmotionPresets } from './emotion-presets.repository.js'
import type { SearchEmotionPresetsInput, EmotionPresetsSearchResult } from './emotion-presets.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createEmotionPresetPost, deleteEmotionPresetPost, getEmotionPresetPost, listEmotionPresetsPost, updateEmotionPresetPost } from './emotion-presets.post.js'
import { preCreateEmotionPreset, preEmotionPresetId, preEmotionPresetLookup, preListEmotionPresets, preUpdateEmotionPreset } from './emotion-presets.pre.js'
import { deleteEmotionPreset, findEmotionPreset, findEmotionPresetBySlug, insertEmotionPreset, listEmotionPresets, updateEmotionPreset } from './emotion-presets.repository.js'
import type { ListEmotionPresetsInput, EmotionPreset, EmotionPresetAttributes, EmotionPresetIdInput, EmotionPresetList, UpdateEmotionPresetInput } from './emotion-presets.schemas.js'

function canAccess(principal: Principal | null, emotionPreset: EmotionPreset): principal is Principal {
  return principal !== null && (emotionPreset.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Emotion preset not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     EmotionPresetInput:
 *       type: object
 *       required: [slug, name, category, valence, intensity, sortOrder]
 *       properties:
 *         slug:
 *           type: string
 *           maxLength: 64
 *           description: "Unique stable preset identifier"
 *         name:
 *           type: string
 *           maxLength: 64
 *           description: "Display label of the emotion"
 *         category:
 *           type: string
 *           maxLength: 32
 *           description: "Emotion family: joy, calm, love, energy, neutral, fatigue, sadness, anxiety, anger"
 *         valence:
 *           type: string
 *           maxLength: 32
 *           description: "positive, neutral, or negative"
 *         intensity:
 *           type: integer
 *           minimum: 1
 *           maximum: 3
 *           description: "Relative intensity from 1 mild to 3 intense"
 *         emoji:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional icon or emoji glyph"
 *         sortOrder:
 *           type: integer
 *           minimum: 1
 *           maximum: 200
 *           description: "Canonical display order"
 *     EmotionPresetChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         slug:
 *           type: string
 *           maxLength: 64
 *           description: "Unique stable preset identifier"
 *         name:
 *           type: string
 *           maxLength: 64
 *           description: "Display label of the emotion"
 *         category:
 *           type: string
 *           maxLength: 32
 *           description: "Emotion family: joy, calm, love, energy, neutral, fatigue, sadness, anxiety, anger"
 *         valence:
 *           type: string
 *           maxLength: 32
 *           description: "positive, neutral, or negative"
 *         intensity:
 *           type: integer
 *           minimum: 1
 *           maximum: 3
 *           description: "Relative intensity from 1 mild to 3 intense"
 *         emoji:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional icon or emoji glyph"
 *         sortOrder:
 *           type: integer
 *           minimum: 1
 *           maximum: 200
 *           description: "Canonical display order"
 *     EmotionPreset:
 *       allOf:
 *         - $ref: '#/components/schemas/EmotionPresetInput'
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
 *     EmotionPresetList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/EmotionPreset'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('emotion-presets')
export class EmotionPresetsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListEmotionPresetsInput, EmotionPreset[], EmotionPresetList> = {
    name: 'emotion-presets.list',
    mode: 'read',
    security: { auth: 'public' },
    pre: preListEmotionPresets,
    controller: (context) => this.listEmotionPresets(context),
    post: listEmotionPresetsPost
  }

  private readonly getOperation: OperationDefinition<EmotionPresetIdInput, EmotionPreset, EmotionPreset> = {
    name: 'emotion-presets.get',
    mode: 'read',
    security: { auth: 'public' },
    pre: preEmotionPresetLookup,
    controller: (context) => this.getEmotionPreset(context),
    post: getEmotionPresetPost
  }

  private readonly createOperation: OperationDefinition<EmotionPresetAttributes, EmotionPreset, EmotionPreset> = {
    name: 'emotion-presets.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'emotionPreset', action: 'create' } },
    pre: preCreateEmotionPreset,
    controller: (context) => this.createEmotionPreset(context),
    post: createEmotionPresetPost
  }

  private readonly updateOperation: OperationDefinition<UpdateEmotionPresetInput, EmotionPreset, EmotionPreset> = {
    name: 'emotion-presets.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'emotionPreset', action: 'update' } },
    pre: preUpdateEmotionPreset,
    controller: (context) => this.updateEmotionPreset(context),
    post: updateEmotionPresetPost
  }

  private readonly deleteOperation: OperationDefinition<EmotionPresetIdInput, EmotionPreset, null> = {
    name: 'emotion-presets.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'emotionPreset', action: 'delete' } },
    pre: preEmotionPresetId,
    controller: (context) => this.deleteEmotionPreset(context),
    post: deleteEmotionPresetPost
  }

  /**
   * @openapi
   * /emotion-presets:
   *   get:
   *     tags: [Emotion presets]
   *     summary: List emotion presets visible to the caller
   *     security: []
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
   *         description: A page of emotion presets
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/EmotionPresetList'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   */
  @Get()
  list(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.listOperation, 'none')
  }

  /**
   * @openapi
   * /emotion-presets:
   *   post:
   *     tags: [Emotion presets]
   *     summary: Create a emotion preset
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/EmotionPresetInput'
   *     responses:
   *       201:
   *         description: The created emotion preset
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/EmotionPreset'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       409:
   *         $ref: '#/components/responses/Conflict'
   */
  @Post()
  create(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.createOperation)
  }

  private readonly searchOperation: OperationDefinition<SearchEmotionPresetsInput, EmotionPresetsSearchResult, EmotionPresetsSearchResult> = {
    name: 'emotion-presets.search',
    mode: 'read',
    security: { auth: 'public' },
    pre: preSearchEmotionPresets,
    controller: (context) => this.searchEmotionPresets(context),
    post: searchEmotionPresetsPost
  }

  /**
   * @openapi
   * /emotion-presets/search:
   *   get:
   *     tags: [Emotion presets]
   *     summary: Search emotion presets with filtered facets
   *     security: []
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
   *           enum: [sortOrder, name, intensity]
   *           default: sortOrder
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: category
   *         schema:
   *           type: string
   *       - in: query
   *         name: valence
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
   *                         $ref: '#/components/schemas/EmotionPreset'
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
   */
  @Get('search')
  search(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.searchOperation, 'none')
  }

  private async searchEmotionPresets(context: ControllerContext<SearchEmotionPresetsInput>): Promise<ControllerResult<EmotionPresetsSearchResult>> {
    const ownerId = null
    return controllerOk(await searchEmotionPresets(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /emotion-presets/{id}:
   *   get:
   *     tags: [Emotion presets]
   *     summary: Fetch one emotion preset by slug or UUID
   *     security: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: The emotion preset
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/EmotionPreset'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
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
   * /emotion-presets/{id}:
   *   patch:
   *     tags: [Emotion presets]
   *     summary: Update a emotion preset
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
   *             $ref: '#/components/schemas/EmotionPresetChanges'
   *     responses:
   *       200:
   *         description: The updated emotion preset
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/EmotionPreset'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   *       409:
   *         $ref: '#/components/responses/Conflict'
   */
  @Patch(':id')
  update(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.updateOperation)
  }

  /**
   * @openapi
   * /emotion-presets/{id}:
   *   delete:
   *     tags: [Emotion presets]
   *     summary: Delete a emotion preset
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
   *         description: The emotion preset was deleted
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

  private async listEmotionPresets(context: ControllerContext<ListEmotionPresetsInput>): Promise<ControllerResult<EmotionPreset[]>> {
    const ownerId = null
    return controllerOk(await listEmotionPresets(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getEmotionPreset(context: ControllerContext<EmotionPresetIdInput>): Promise<ControllerResult<EmotionPreset>> {
    const existing = (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(context.input.id) ? await findEmotionPreset(context.db, context.input.id) : await findEmotionPresetBySlug(context.db, context.input.id))
    if (existing === null) return notFound()
    return controllerOk(existing)
  }

  private async createEmotionPreset(context: ControllerContext<EmotionPresetAttributes>): Promise<ControllerResult<EmotionPreset>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const emotionPreset: EmotionPreset = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertEmotionPreset(context.db, emotionPreset)
    return controllerOk(emotionPreset)
  }

  private async updateEmotionPreset(context: ControllerContext<UpdateEmotionPresetInput>): Promise<ControllerResult<EmotionPreset>> {
    const existing = await findEmotionPreset(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = this.clock.now()
    await updateEmotionPreset(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteEmotionPreset(context: ControllerContext<EmotionPresetIdInput>): Promise<ControllerResult<EmotionPreset>> {
    const existing = await findEmotionPreset(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteEmotionPreset(context.db, existing.id)
    return controllerOk(existing)
  }
}
