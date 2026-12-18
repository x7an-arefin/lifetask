import { preSearchSyncDevices } from './sync-devices.pre.js'
import { searchSyncDevicesPost } from './sync-devices.post.js'
import { searchSyncDevices } from './sync-devices.repository.js'
import type { SearchSyncDevicesInput, SyncDevicesSearchResult } from './sync-devices.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createSyncDevicePost, deleteSyncDevicePost, getSyncDevicePost, listSyncDevicesPost, updateSyncDevicePost } from './sync-devices.post.js'
import { preCreateSyncDevice, preSyncDeviceId, preListSyncDevices, preUpdateSyncDevice } from './sync-devices.pre.js'
import { deleteSyncDevice, findSyncDevice, insertSyncDevice, listSyncDevices, updateSyncDevice } from './sync-devices.repository.js'
import type { ListSyncDevicesInput, SyncDevice, SyncDeviceAttributes, SyncDeviceIdInput, SyncDeviceList, UpdateSyncDeviceInput } from './sync-devices.schemas.js'

function canAccess(principal: Principal | null, syncDevice: SyncDevice): principal is Principal {
  return principal !== null && (syncDevice.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Sync device not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     SyncDeviceInput:
 *       type: object
 *       required: [deviceKey, deviceName, platform, lastSyncVersion, lastSeenAt, isRevoked]
 *       properties:
 *         deviceKey:
 *           type: string
 *           maxLength: 96
 *           description: "Globally unique client device identifier"
 *         deviceName:
 *           type: string
 *           maxLength: 120
 *           description: "Friendly device name"
 *         platform:
 *           type: string
 *           maxLength: 32
 *           description: "macos, windows, linux, ios, android, or web"
 *         appVersion:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Installed client version string"
 *         lastSyncVersion:
 *           type: integer
 *           minimum: 0
 *           description: "Highest sync sequence acknowledged by this device"
 *         lastSeenAt:
 *           type: integer
 *           minimum: 0
 *           description: "Last contact timestamp in epoch ms"
 *         isRevoked:
 *           type: boolean
 *           description: "True if the device was signed out or revoked"
 *     SyncDeviceChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         deviceKey:
 *           type: string
 *           maxLength: 96
 *           description: "Globally unique client device identifier"
 *         deviceName:
 *           type: string
 *           maxLength: 120
 *           description: "Friendly device name"
 *         platform:
 *           type: string
 *           maxLength: 32
 *           description: "macos, windows, linux, ios, android, or web"
 *         appVersion:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Installed client version string"
 *         lastSyncVersion:
 *           type: integer
 *           minimum: 0
 *           description: "Highest sync sequence acknowledged by this device"
 *         lastSeenAt:
 *           type: integer
 *           minimum: 0
 *           description: "Last contact timestamp in epoch ms"
 *         isRevoked:
 *           type: boolean
 *           description: "True if the device was signed out or revoked"
 *     SyncDevice:
 *       allOf:
 *         - $ref: '#/components/schemas/SyncDeviceInput'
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
 *     SyncDeviceList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SyncDevice'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('sync-devices')
export class SyncDevicesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListSyncDevicesInput, SyncDevice[], SyncDeviceList> = {
    name: 'sync-devices.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'syncDevice', action: 'read' } },
    pre: preListSyncDevices,
    controller: (context) => this.listSyncDevices(context),
    post: listSyncDevicesPost
  }

  private readonly getOperation: OperationDefinition<SyncDeviceIdInput, SyncDevice, SyncDevice> = {
    name: 'sync-devices.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'syncDevice', action: 'read' } },
    pre: preSyncDeviceId,
    controller: (context) => this.getSyncDevice(context),
    post: getSyncDevicePost
  }

  private readonly createOperation: OperationDefinition<SyncDeviceAttributes, SyncDevice, SyncDevice> = {
    name: 'sync-devices.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'syncDevice', action: 'create' } },
    pre: preCreateSyncDevice,
    controller: (context) => this.createSyncDevice(context),
    post: createSyncDevicePost
  }

  private readonly updateOperation: OperationDefinition<UpdateSyncDeviceInput, SyncDevice, SyncDevice> = {
    name: 'sync-devices.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'syncDevice', action: 'update' } },
    pre: preUpdateSyncDevice,
    controller: (context) => this.updateSyncDevice(context),
    post: updateSyncDevicePost
  }

  private readonly deleteOperation: OperationDefinition<SyncDeviceIdInput, SyncDevice, null> = {
    name: 'sync-devices.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'syncDevice', action: 'delete' } },
    pre: preSyncDeviceId,
    controller: (context) => this.deleteSyncDevice(context),
    post: deleteSyncDevicePost
  }

  /**
   * @openapi
   * /sync-devices:
   *   get:
   *     tags: [Sync devices]
   *     summary: List sync devices visible to the caller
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
   *         description: A page of sync devices
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/SyncDeviceList'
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
   * /sync-devices:
   *   post:
   *     tags: [Sync devices]
   *     summary: Create a sync device
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/SyncDeviceInput'
   *     responses:
   *       201:
   *         description: The created sync device
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/SyncDevice'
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

  private readonly searchOperation: OperationDefinition<SearchSyncDevicesInput, SyncDevicesSearchResult, SyncDevicesSearchResult> = {
    name: 'sync-devices.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'syncDevice', action: 'read' } },
    pre: preSearchSyncDevices,
    controller: (context) => this.searchSyncDevices(context),
    post: searchSyncDevicesPost
  }

  /**
   * @openapi
   * /sync-devices/search:
   *   get:
   *     tags: [Sync devices]
   *     summary: Search sync devices with filtered facets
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
   *           enum: [lastSeenAt, lastSyncVersion, createdAt]
   *           default: lastSeenAt
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: platform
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
   *                         $ref: '#/components/schemas/SyncDevice'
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

  private async searchSyncDevices(context: ControllerContext<SearchSyncDevicesInput>): Promise<ControllerResult<SyncDevicesSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchSyncDevices(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /sync-devices/{id}:
   *   get:
   *     tags: [Sync devices]
   *     summary: Fetch one sync device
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
   *         description: The sync device
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/SyncDevice'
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
   * /sync-devices/{id}:
   *   patch:
   *     tags: [Sync devices]
   *     summary: Update a sync device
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
   *             $ref: '#/components/schemas/SyncDeviceChanges'
   *     responses:
   *       200:
   *         description: The updated sync device
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/SyncDevice'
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
   * /sync-devices/{id}:
   *   delete:
   *     tags: [Sync devices]
   *     summary: Delete a sync device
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
   *         description: The sync device was deleted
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

  private async listSyncDevices(context: ControllerContext<ListSyncDevicesInput>): Promise<ControllerResult<SyncDevice[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listSyncDevices(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getSyncDevice(context: ControllerContext<SyncDeviceIdInput>): Promise<ControllerResult<SyncDevice>> {
    const existing = await findSyncDevice(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createSyncDevice(context: ControllerContext<SyncDeviceAttributes>): Promise<ControllerResult<SyncDevice>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const syncDevice: SyncDevice = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertSyncDevice(context.db, syncDevice)
    return controllerOk(syncDevice)
  }

  private async updateSyncDevice(context: ControllerContext<UpdateSyncDeviceInput>): Promise<ControllerResult<SyncDevice>> {
    const existing = await findSyncDevice(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateSyncDevice(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteSyncDevice(context: ControllerContext<SyncDeviceIdInput>): Promise<ControllerResult<SyncDevice>> {
    const existing = await findSyncDevice(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteSyncDevice(context.db, existing.id)
    return controllerOk(existing)
  }
}
