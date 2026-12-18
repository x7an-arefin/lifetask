import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createUserVaultPost, deleteUserVaultPost, getUserVaultPost, listUserVaultsPost, updateUserVaultPost } from './user-vaults.post.js'
import { preCreateUserVault, preUserVaultId, preListUserVaults, preUpdateUserVault } from './user-vaults.pre.js'
import { deleteUserVault, findUserVault, insertUserVault, listUserVaults, updateUserVault } from './user-vaults.repository.js'
import type { ListUserVaultsInput, UserVault, UserVaultAttributes, UserVaultIdInput, UserVaultList, UpdateUserVaultInput } from './user-vaults.schemas.js'

function canAccess(principal: Principal | null, userVault: UserVault): principal is Principal {
  return principal !== null && userVault.ownerId === principal.userId
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'User vault not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     UserVaultInput:
 *       type: object
 *       required: [algorithm, kdfAlgorithm, kdfSalt, publicKey, recoveryKitConfigured, keyVersion]
 *       properties:
 *         algorithm:
 *           type: string
 *           maxLength: 64
 *           description: "Asymmetric and symmetric suite such as nacl-curve25519-xsalsa20-poly1305"
 *         kdfAlgorithm:
 *           type: string
 *           maxLength: 32
 *           description: "Key derivation algorithm such as argon2id"
 *         kdfSalt:
 *           type: string
 *           maxLength: 128
 *           description: "Base64 salt used client-side to derive the master key"
 *         publicKey:
 *           type: string
 *           maxLength: 256
 *           description: "Account Curve25519 public key for asymmetric one-way ingest encryption"
 *         encryptedPrivateKey:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Optional client-wrapped private key ciphertext"
 *         encryptedPrivateKeyNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Nonce for encryptedPrivateKey"
 *         recoveryKitConfigured:
 *           type: boolean
 *           description: "Whether the user generated their 24-word recovery kit"
 *         recoveryKitVerifiedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Epoch ms when recovery kit backup was confirmed"
 *         inboundEmailAlias:
 *           type: [string, 'null']
 *           maxLength: 96
 *           description: "Dedicated inbound email-to-task local-part token"
 *         inboundEmailAreaId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Default target Area UUID for inbound email tasks"
 *         keyVersion:
 *           type: integer
 *           minimum: 1
 *           maximum: 1000
 *           description: "Monotonic vault key rotation version"
 *     UserVaultChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         algorithm:
 *           type: string
 *           maxLength: 64
 *           description: "Asymmetric and symmetric suite such as nacl-curve25519-xsalsa20-poly1305"
 *         kdfAlgorithm:
 *           type: string
 *           maxLength: 32
 *           description: "Key derivation algorithm such as argon2id"
 *         kdfSalt:
 *           type: string
 *           maxLength: 128
 *           description: "Base64 salt used client-side to derive the master key"
 *         publicKey:
 *           type: string
 *           maxLength: 256
 *           description: "Account Curve25519 public key for asymmetric one-way ingest encryption"
 *         encryptedPrivateKey:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "Optional client-wrapped private key ciphertext"
 *         encryptedPrivateKeyNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Nonce for encryptedPrivateKey"
 *         recoveryKitConfigured:
 *           type: boolean
 *           description: "Whether the user generated their 24-word recovery kit"
 *         recoveryKitVerifiedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Epoch ms when recovery kit backup was confirmed"
 *         inboundEmailAlias:
 *           type: [string, 'null']
 *           maxLength: 96
 *           description: "Dedicated inbound email-to-task local-part token"
 *         inboundEmailAreaId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Default target Area UUID for inbound email tasks"
 *         keyVersion:
 *           type: integer
 *           minimum: 1
 *           maximum: 1000
 *           description: "Monotonic vault key rotation version"
 *     UserVault:
 *       allOf:
 *         - $ref: '#/components/schemas/UserVaultInput'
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
 *     UserVaultList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/UserVault'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('user-vaults')
export class UserVaultsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListUserVaultsInput, UserVault[], UserVaultList> = {
    name: 'user-vaults.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'userVault', action: 'read' } },
    pre: preListUserVaults,
    controller: (context) => this.listUserVaults(context),
    post: listUserVaultsPost
  }

  private readonly getOperation: OperationDefinition<UserVaultIdInput, UserVault, UserVault> = {
    name: 'user-vaults.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'userVault', action: 'read' } },
    pre: preUserVaultId,
    controller: (context) => this.getUserVault(context),
    post: getUserVaultPost
  }

  private readonly createOperation: OperationDefinition<UserVaultAttributes, UserVault, UserVault> = {
    name: 'user-vaults.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'userVault', action: 'create' } },
    pre: preCreateUserVault,
    controller: (context) => this.createUserVault(context),
    post: createUserVaultPost
  }

  private readonly updateOperation: OperationDefinition<UpdateUserVaultInput, UserVault, UserVault> = {
    name: 'user-vaults.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'userVault', action: 'update' } },
    pre: preUpdateUserVault,
    controller: (context) => this.updateUserVault(context),
    post: updateUserVaultPost
  }

  private readonly deleteOperation: OperationDefinition<UserVaultIdInput, UserVault, null> = {
    name: 'user-vaults.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'userVault', action: 'delete' } },
    pre: preUserVaultId,
    controller: (context) => this.deleteUserVault(context),
    post: deleteUserVaultPost
  }

  /**
   * @openapi
   * /user-vaults:
   *   get:
   *     tags: [User vaults]
   *     summary: List user vaults visible to the caller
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
   *         description: A page of user vaults
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/UserVaultList'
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
   * /user-vaults:
   *   post:
   *     tags: [User vaults]
   *     summary: Create a user vault
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UserVaultInput'
   *     responses:
   *       201:
   *         description: The created user vault
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/UserVault'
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

  /**
   * @openapi
   * /user-vaults/{id}:
   *   get:
   *     tags: [User vaults]
   *     summary: Fetch one user vault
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
   *         description: The user vault
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/UserVault'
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
   * /user-vaults/{id}:
   *   patch:
   *     tags: [User vaults]
   *     summary: Update a user vault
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
   *             $ref: '#/components/schemas/UserVaultChanges'
   *     responses:
   *       200:
   *         description: The updated user vault
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/UserVault'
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
   * /user-vaults/{id}:
   *   delete:
   *     tags: [User vaults]
   *     summary: Delete a user vault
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
   *         description: The user vault was deleted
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

  private async listUserVaults(context: ControllerContext<ListUserVaultsInput>): Promise<ControllerResult<UserVault[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.userId
    return controllerOk(await listUserVaults(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getUserVault(context: ControllerContext<UserVaultIdInput>): Promise<ControllerResult<UserVault>> {
    const existing = await findUserVault(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createUserVault(context: ControllerContext<UserVaultAttributes>): Promise<ControllerResult<UserVault>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    if ((await listUserVaults(context.db, principal.userId, 1, 0)).length) return controllerFail('CONFLICT', 'Vault already configured', 409)
    const userVault: UserVault = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertUserVault(context.db, userVault)
    return controllerOk(userVault)
  }

  private async updateUserVault(context: ControllerContext<UpdateUserVaultInput>): Promise<ControllerResult<UserVault>> {
    const existing = await findUserVault(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateUserVault(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteUserVault(context: ControllerContext<UserVaultIdInput>): Promise<ControllerResult<UserVault>> {
    const existing = await findUserVault(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteUserVault(context.db, existing.id)
    return controllerOk(existing)
  }
}
