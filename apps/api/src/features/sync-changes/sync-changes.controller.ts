import { preSearchSyncChanges } from './sync-changes.pre.js'
import { searchSyncChangesPost } from './sync-changes.post.js'
import { searchSyncChanges } from './sync-changes.repository.js'
import type { SearchSyncChangesInput, SyncChangesSearchResult } from './sync-changes.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createSyncChangePost, deleteSyncChangePost, getSyncChangePost, listSyncChangesPost, updateSyncChangePost } from './sync-changes.post.js'
import { preCreateSyncChange, preSyncChangeId, preListSyncChanges, preUpdateSyncChange } from './sync-changes.pre.js'
import { deleteSyncChange, findSyncChange, insertSyncChange, listSyncChanges, updateSyncChange } from './sync-changes.repository.js'
import type { ListSyncChangesInput, SyncChange, SyncChangeAttributes, SyncChangeIdInput, SyncChangeList, UpdateSyncChangeInput } from './sync-changes.schemas.js'

function canAccess(principal: Principal | null, syncChange: SyncChange): principal is Principal {
  return principal !== null && (syncChange.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Sync change not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     SyncChangeInput:
 *       type: object
 *       required: [deviceId, entityType, entityId, operation, version, encryptedDelta, encryptionNonce, isTombstone]
 *       properties:
 *         deviceId:
 *           type: string
 *           maxLength: 64
 *           description: "Originating device key"
 *         entityType:
 *           type: string
 *           maxLength: 48
 *           description: "Domain entity type such as task, note, habit, journal_entry, or contact"
 *         entityId:
 *           type: string
 *           maxLength: 64
 *           description: "UUID of the mutated entity"
 *         operation:
 *           type: string
 *           maxLength: 32
 *           description: "upsert or delete"
 *         version:
 *           type: integer
 *           minimum: 1
 *           description: "Monotonic per-user sync sequence number"
 *         encryptedDelta:
 *           type: string
 *           maxLength: 100000
 *           description: "Opaque E2EE CRDT or delta payload"
 *         encryptionNonce:
 *           type: string
 *           maxLength: 64
 *           description: "Base64 NaCl nonce for the delta"
 *         isTombstone:
 *           type: boolean
 *           description: "True when representing a deletion tombstone"
 *     SyncChangeChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         deviceId:
 *           type: string
 *           maxLength: 64
 *           description: "Originating device key"
 *         entityType:
 *           type: string
 *           maxLength: 48
 *           description: "Domain entity type such as task, note, habit, journal_entry, or contact"
 *         entityId:
 *           type: string
 *           maxLength: 64
 *           description: "UUID of the mutated entity"
 *         operation:
 *           type: string
 *           maxLength: 32
 *           description: "upsert or delete"
 *         version:
 *           type: integer
 *           minimum: 1
 *           description: "Monotonic per-user sync sequence number"
 *         encryptedDelta:
 *           type: string
 *           maxLength: 100000
 *           description: "Opaque E2EE CRDT or delta payload"
 *         encryptionNonce:
 *           type: string
 *           maxLength: 64
 *           description: "Base64 NaCl nonce for the delta"
 *         isTombstone:
 *           type: boolean
 *           description: "True when representing a deletion tombstone"
 *     SyncChange:
 *       allOf:
 *         - $ref: '#/components/schemas/SyncChangeInput'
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
 *     SyncChangeList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SyncChange'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('sync-changes')
export class SyncChangesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListSyncChangesInput, SyncChange[], SyncChangeList> = {
    name: 'sync-changes.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'syncChange', action: 'read' } },
    pre: preListSyncChanges,
    controller: (context) => this.listSyncChanges(context),
    post: listSyncChangesPost
  }

  private readonly getOperation: OperationDefinition<SyncChangeIdInput, SyncChange, SyncChange> = {
    name: 'sync-changes.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'syncChange', action: 'read' } },
    pre: preSyncChangeId,
    controller: (context) => this.getSyncChange(context),
    post: getSyncChangePost
  }

  private readonly createOperation: OperationDefinition<SyncChangeAttributes, SyncChange, SyncChange> = {
    name: 'sync-changes.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'syncChange', action: 'create' } },
    pre: preCreateSyncChange,
    controller: (context) => this.createSyncChange(context),
    post: createSyncChangePost
  }

  private readonly updateOperation: OperationDefinition<UpdateSyncChangeInput, SyncChange, SyncChange> = {
    name: 'sync-changes.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'syncChange', action: 'update' } },
    pre: preUpdateSyncChange,
    controller: (context) => this.updateSyncChange(context),
    post: updateSyncChangePost
  }

  private readonly deleteOperation: OperationDefinition<SyncChangeIdInput, SyncChange, null> = {
    name: 'sync-changes.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'syncChange', action: 'delete' } },
    pre: preSyncChangeId,
    controller: (context) => this.deleteSyncChange(context),
    post: deleteSyncChangePost
  }

  /**
   * @openapi
   * /sync-changes:
   *   get:
   *     tags: [Sync changes]
   *     summary: List sync changes visible to the caller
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
   *         description: A page of sync changes
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/SyncChangeList'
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
   * /sync-changes:
   *   post:
   *     tags: [Sync changes]
   *     summary: Create a sync change
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/SyncChangeInput'
   *     responses:
   *       201:
   *         description: The created sync change
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/SyncChange'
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

  private readonly searchOperation: OperationDefinition<SearchSyncChangesInput, SyncChangesSearchResult, SyncChangesSearchResult> = {
    name: 'sync-changes.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'syncChange', action: 'read' } },
    pre: preSearchSyncChanges,
    controller: (context) => this.searchSyncChanges(context),
    post: searchSyncChangesPost
  }

  /**
   * @openapi
   * /sync-changes/search:
   *   get:
   *     tags: [Sync changes]
   *     summary: Search sync changes with filtered facets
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
   *           enum: [version, createdAt]
   *           default: version
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: deviceId
   *         schema:
   *           type: string
   *       - in: query
   *         name: entityType
   *         schema:
   *           type: string
   *       - in: query
   *         name: operation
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
   *                         $ref: '#/components/schemas/SyncChange'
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

  private async searchSyncChanges(context: ControllerContext<SearchSyncChangesInput>): Promise<ControllerResult<SyncChangesSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchSyncChanges(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /sync-changes/{id}:
   *   get:
   *     tags: [Sync changes]
   *     summary: Fetch one sync change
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
   *         description: The sync change
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/SyncChange'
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
   * /sync-changes/{id}:
   *   patch:
   *     tags: [Sync changes]
   *     summary: Update a sync change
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
   *             $ref: '#/components/schemas/SyncChangeChanges'
   *     responses:
   *       200:
   *         description: The updated sync change
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/SyncChange'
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
   * /sync-changes/{id}:
   *   delete:
   *     tags: [Sync changes]
   *     summary: Delete a sync change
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
   *         description: The sync change was deleted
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

  private async listSyncChanges(context: ControllerContext<ListSyncChangesInput>): Promise<ControllerResult<SyncChange[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listSyncChanges(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getSyncChange(context: ControllerContext<SyncChangeIdInput>): Promise<ControllerResult<SyncChange>> {
    const existing = await findSyncChange(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createSyncChange(context: ControllerContext<SyncChangeAttributes>): Promise<ControllerResult<SyncChange>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const syncChange: SyncChange = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertSyncChange(context.db, syncChange)
    return controllerOk(syncChange)
  }

  private async updateSyncChange(context: ControllerContext<UpdateSyncChangeInput>): Promise<ControllerResult<SyncChange>> {
    const existing = await findSyncChange(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = this.clock.now()
    await updateSyncChange(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteSyncChange(context: ControllerContext<SyncChangeIdInput>): Promise<ControllerResult<SyncChange>> {
    const existing = await findSyncChange(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteSyncChange(context.db, existing.id)
    return controllerOk(existing)
  }
}
