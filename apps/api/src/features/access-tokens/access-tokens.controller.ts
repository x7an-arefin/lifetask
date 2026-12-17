import { preSearchAccessTokens } from './access-tokens.pre.js'
import { searchAccessTokensPost } from './access-tokens.post.js'
import { searchAccessTokens } from './access-tokens.repository.js'
import type { SearchAccessTokensInput, AccessTokensSearchResult } from './access-tokens.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createAccessTokenPost, deleteAccessTokenPost, getAccessTokenPost, listAccessTokensPost, updateAccessTokenPost } from './access-tokens.post.js'
import { preCreateAccessToken, preAccessTokenId, preListAccessTokens, preUpdateAccessToken } from './access-tokens.pre.js'
import { deleteAccessToken, findAccessToken, insertAccessToken, listAccessTokens, updateAccessToken } from './access-tokens.repository.js'
import type { ListAccessTokensInput, AccessToken, AccessTokenAttributes, AccessTokenIdInput, AccessTokenList, UpdateAccessTokenInput } from './access-tokens.schemas.js'

function canAccess(principal: Principal | null, accessToken: AccessToken): principal is Principal {
  return principal !== null && (accessToken.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Access token not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     AccessTokenInput:
 *       type: object
 *       required: [name, tokenPrefix, tokenHash, scopes, isRevoked]
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 120
 *           description: "User-chosen label such as Zapier or Apple Shortcuts"
 *         tokenPrefix:
 *           type: string
 *           maxLength: 32
 *           description: "Non-secret leading characters for identification"
 *         tokenHash:
 *           type: string
 *           maxLength: 64
 *           description: "SHA-256 hex digest of the bearer token; raw token is never stored"
 *         scopes:
 *           type: string
 *           maxLength: 255
 *           description: "Comma-separated one-way ingest scopes"
 *         lastUsedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Timestamp of most recent ingest call in epoch ms"
 *         expiresAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Optional expiration timestamp in epoch ms"
 *         isRevoked:
 *           type: boolean
 *           description: "True once revoked"
 *         revokedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Revocation timestamp in epoch ms"
 *     AccessTokenChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 120
 *           description: "User-chosen label such as Zapier or Apple Shortcuts"
 *         tokenPrefix:
 *           type: string
 *           maxLength: 32
 *           description: "Non-secret leading characters for identification"
 *         tokenHash:
 *           type: string
 *           maxLength: 64
 *           description: "SHA-256 hex digest of the bearer token; raw token is never stored"
 *         scopes:
 *           type: string
 *           maxLength: 255
 *           description: "Comma-separated one-way ingest scopes"
 *         lastUsedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Timestamp of most recent ingest call in epoch ms"
 *         expiresAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Optional expiration timestamp in epoch ms"
 *         isRevoked:
 *           type: boolean
 *           description: "True once revoked"
 *         revokedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Revocation timestamp in epoch ms"
 *     AccessToken:
 *       allOf:
 *         - $ref: '#/components/schemas/AccessTokenInput'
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
 *     AccessTokenList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/AccessToken'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('access-tokens')
export class AccessTokensController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListAccessTokensInput, AccessToken[], AccessTokenList> = {
    name: 'access-tokens.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'accessToken', action: 'read' } },
    pre: preListAccessTokens,
    controller: (context) => this.listAccessTokens(context),
    post: listAccessTokensPost
  }

  private readonly getOperation: OperationDefinition<AccessTokenIdInput, AccessToken, AccessToken> = {
    name: 'access-tokens.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'accessToken', action: 'read' } },
    pre: preAccessTokenId,
    controller: (context) => this.getAccessToken(context),
    post: getAccessTokenPost
  }

  private readonly createOperation: OperationDefinition<AccessTokenAttributes, AccessToken, AccessToken> = {
    name: 'access-tokens.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'accessToken', action: 'create' } },
    pre: preCreateAccessToken,
    controller: (context) => this.createAccessToken(context),
    post: createAccessTokenPost
  }

  private readonly updateOperation: OperationDefinition<UpdateAccessTokenInput, AccessToken, AccessToken> = {
    name: 'access-tokens.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'accessToken', action: 'update' } },
    pre: preUpdateAccessToken,
    controller: (context) => this.updateAccessToken(context),
    post: updateAccessTokenPost
  }

  private readonly deleteOperation: OperationDefinition<AccessTokenIdInput, AccessToken, null> = {
    name: 'access-tokens.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'accessToken', action: 'delete' } },
    pre: preAccessTokenId,
    controller: (context) => this.deleteAccessToken(context),
    post: deleteAccessTokenPost
  }

  /**
   * @openapi
   * /access-tokens:
   *   get:
   *     tags: [Access tokens]
   *     summary: List access tokens visible to the caller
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
   *         description: A page of access tokens
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/AccessTokenList'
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
   * /access-tokens:
   *   post:
   *     tags: [Access tokens]
   *     summary: Create a access token
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/AccessTokenInput'
   *     responses:
   *       201:
   *         description: The created access token
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/AccessToken'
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

  private readonly searchOperation: OperationDefinition<SearchAccessTokensInput, AccessTokensSearchResult, AccessTokensSearchResult> = {
    name: 'access-tokens.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'accessToken', action: 'read' } },
    pre: preSearchAccessTokens,
    controller: (context) => this.searchAccessTokens(context),
    post: searchAccessTokensPost
  }

  /**
   * @openapi
   * /access-tokens/search:
   *   get:
   *     tags: [Access tokens]
   *     summary: Search access tokens with filtered facets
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
   *           enum: [lastUsedAt, createdAt, updatedAt]
   *           default: lastUsedAt
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: scopes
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
   *                         $ref: '#/components/schemas/AccessToken'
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

  private async searchAccessTokens(context: ControllerContext<SearchAccessTokensInput>): Promise<ControllerResult<AccessTokensSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchAccessTokens(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /access-tokens/{id}:
   *   get:
   *     tags: [Access tokens]
   *     summary: Fetch one access token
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
   *         description: The access token
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/AccessToken'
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
   * /access-tokens/{id}:
   *   patch:
   *     tags: [Access tokens]
   *     summary: Update a access token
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
   *             $ref: '#/components/schemas/AccessTokenChanges'
   *     responses:
   *       200:
   *         description: The updated access token
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/AccessToken'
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
   * /access-tokens/{id}:
   *   delete:
   *     tags: [Access tokens]
   *     summary: Delete a access token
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
   *         description: The access token was deleted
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

  private async listAccessTokens(context: ControllerContext<ListAccessTokensInput>): Promise<ControllerResult<AccessToken[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listAccessTokens(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getAccessToken(context: ControllerContext<AccessTokenIdInput>): Promise<ControllerResult<AccessToken>> {
    const existing = await findAccessToken(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createAccessToken(context: ControllerContext<AccessTokenAttributes>): Promise<ControllerResult<AccessToken>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const accessToken: AccessToken = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertAccessToken(context.db, accessToken)
    return controllerOk(accessToken)
  }

  private async updateAccessToken(context: ControllerContext<UpdateAccessTokenInput>): Promise<ControllerResult<AccessToken>> {
    const existing = await findAccessToken(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = this.clock.now()
    await updateAccessToken(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteAccessToken(context: ControllerContext<AccessTokenIdInput>): Promise<ControllerResult<AccessToken>> {
    const existing = await findAccessToken(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteAccessToken(context.db, existing.id)
    return controllerOk(existing)
  }
}
