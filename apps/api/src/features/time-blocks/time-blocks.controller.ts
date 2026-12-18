import { preSearchTimeBlocks } from './time-blocks.pre.js'
import { searchTimeBlocksPost } from './time-blocks.post.js'
import { searchTimeBlocks } from './time-blocks.repository.js'
import type { SearchTimeBlocksInput, TimeBlocksSearchResult } from './time-blocks.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createTimeBlockPost, deleteTimeBlockPost, getTimeBlockPost, listTimeBlocksPost, updateTimeBlockPost } from './time-blocks.post.js'
import { preCreateTimeBlock, preTimeBlockId, preListTimeBlocks, preUpdateTimeBlock } from './time-blocks.pre.js'
import { deleteTimeBlock, findTimeBlock, insertTimeBlock, listTimeBlocks, updateTimeBlock } from './time-blocks.repository.js'
import type { ListTimeBlocksInput, TimeBlock, TimeBlockAttributes, TimeBlockIdInput, TimeBlockList, UpdateTimeBlockInput } from './time-blocks.schemas.js'

function canAccess(principal: Principal | null, timeBlock: TimeBlock): principal is Principal {
  return principal !== null && (timeBlock.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Time block not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     TimeBlockInput:
 *       type: object
 *       required: [itemType, blockDate, startMinute, durationMinutes, color, status, isEncrypted]
 *       properties:
 *         itemType:
 *           type: string
 *           maxLength: 32
 *           description: "task, habit, or custom"
 *         itemId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Referenced Task UUID or Habit UUID"
 *         title:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Optional label override or custom block title"
 *         blockDate:
 *           type: string
 *           maxLength: 32
 *           description: "Scheduled calendar date in YYYY-MM-DD format"
 *         startMinute:
 *           type: integer
 *           minimum: 0
 *           maximum: 1439
 *           description: "Minutes since midnight"
 *         durationMinutes:
 *           type: integer
 *           minimum: 5
 *           maximum: 1440
 *           description: "Block duration in minutes"
 *         color:
 *           type: string
 *           maxLength: 32
 *           description: "Palette swatch color"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "scheduled, completed, or skipped"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether title is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     TimeBlockChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         itemType:
 *           type: string
 *           maxLength: 32
 *           description: "task, habit, or custom"
 *         itemId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Referenced Task UUID or Habit UUID"
 *         title:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Optional label override or custom block title"
 *         blockDate:
 *           type: string
 *           maxLength: 32
 *           description: "Scheduled calendar date in YYYY-MM-DD format"
 *         startMinute:
 *           type: integer
 *           minimum: 0
 *           maximum: 1439
 *           description: "Minutes since midnight"
 *         durationMinutes:
 *           type: integer
 *           minimum: 5
 *           maximum: 1440
 *           description: "Block duration in minutes"
 *         color:
 *           type: string
 *           maxLength: 32
 *           description: "Palette swatch color"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "scheduled, completed, or skipped"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether title is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     TimeBlock:
 *       allOf:
 *         - $ref: '#/components/schemas/TimeBlockInput'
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
 *     TimeBlockList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/TimeBlock'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('time-blocks')
export class TimeBlocksController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListTimeBlocksInput, TimeBlock[], TimeBlockList> = {
    name: 'time-blocks.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'timeBlock', action: 'read' } },
    pre: preListTimeBlocks,
    controller: (context) => this.listTimeBlocks(context),
    post: listTimeBlocksPost
  }

  private readonly getOperation: OperationDefinition<TimeBlockIdInput, TimeBlock, TimeBlock> = {
    name: 'time-blocks.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'timeBlock', action: 'read' } },
    pre: preTimeBlockId,
    controller: (context) => this.getTimeBlock(context),
    post: getTimeBlockPost
  }

  private readonly createOperation: OperationDefinition<TimeBlockAttributes, TimeBlock, TimeBlock> = {
    name: 'time-blocks.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'timeBlock', action: 'create' } },
    pre: preCreateTimeBlock,
    controller: (context) => this.createTimeBlock(context),
    post: createTimeBlockPost
  }

  private readonly updateOperation: OperationDefinition<UpdateTimeBlockInput, TimeBlock, TimeBlock> = {
    name: 'time-blocks.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'timeBlock', action: 'update' } },
    pre: preUpdateTimeBlock,
    controller: (context) => this.updateTimeBlock(context),
    post: updateTimeBlockPost
  }

  private readonly deleteOperation: OperationDefinition<TimeBlockIdInput, TimeBlock, null> = {
    name: 'time-blocks.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'timeBlock', action: 'delete' } },
    pre: preTimeBlockId,
    controller: (context) => this.deleteTimeBlock(context),
    post: deleteTimeBlockPost
  }

  /**
   * @openapi
   * /time-blocks:
   *   get:
   *     tags: [Time blocks]
   *     summary: List time blocks visible to the caller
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
   *         description: A page of time blocks
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TimeBlockList'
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
   * /time-blocks:
   *   post:
   *     tags: [Time blocks]
   *     summary: Create a time block
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/TimeBlockInput'
   *     responses:
   *       201:
   *         description: The created time block
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TimeBlock'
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

  private readonly searchOperation: OperationDefinition<SearchTimeBlocksInput, TimeBlocksSearchResult, TimeBlocksSearchResult> = {
    name: 'time-blocks.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'timeBlock', action: 'read' } },
    pre: preSearchTimeBlocks,
    controller: (context) => this.searchTimeBlocks(context),
    post: searchTimeBlocksPost
  }

  /**
   * @openapi
   * /time-blocks/search:
   *   get:
   *     tags: [Time blocks]
   *     summary: Search time blocks with filtered facets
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
   *           enum: [blockDate, startMinute, durationMinutes, createdAt]
   *           default: blockDate
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: blockDate
   *         schema:
   *           type: string
   *       - in: query
   *         name: itemType
   *         schema:
   *           type: string
   *       - in: query
   *         name: itemId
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
   *                         $ref: '#/components/schemas/TimeBlock'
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

  private async searchTimeBlocks(context: ControllerContext<SearchTimeBlocksInput>): Promise<ControllerResult<TimeBlocksSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchTimeBlocks(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /time-blocks/{id}:
   *   get:
   *     tags: [Time blocks]
   *     summary: Fetch one time block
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
   *         description: The time block
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TimeBlock'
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
   * /time-blocks/{id}:
   *   patch:
   *     tags: [Time blocks]
   *     summary: Update a time block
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
   *             $ref: '#/components/schemas/TimeBlockChanges'
   *     responses:
   *       200:
   *         description: The updated time block
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TimeBlock'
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
   * /time-blocks/{id}:
   *   delete:
   *     tags: [Time blocks]
   *     summary: Delete a time block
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
   *         description: The time block was deleted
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

  private async listTimeBlocks(context: ControllerContext<ListTimeBlocksInput>): Promise<ControllerResult<TimeBlock[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listTimeBlocks(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getTimeBlock(context: ControllerContext<TimeBlockIdInput>): Promise<ControllerResult<TimeBlock>> {
    const existing = await findTimeBlock(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createTimeBlock(context: ControllerContext<TimeBlockAttributes>): Promise<ControllerResult<TimeBlock>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const timeBlock: TimeBlock = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertTimeBlock(context.db, timeBlock)
    return controllerOk(timeBlock)
  }

  private async updateTimeBlock(context: ControllerContext<UpdateTimeBlockInput>): Promise<ControllerResult<TimeBlock>> {
    const existing = await findTimeBlock(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateTimeBlock(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteTimeBlock(context: ControllerContext<TimeBlockIdInput>): Promise<ControllerResult<TimeBlock>> {
    const existing = await findTimeBlock(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteTimeBlock(context.db, existing.id)
    return controllerOk(existing)
  }
}
