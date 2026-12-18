import { preSearchNotebooks } from './notebooks.pre.js'
import { searchNotebooksPost } from './notebooks.post.js'
import { searchNotebooks } from './notebooks.repository.js'
import type { SearchNotebooksInput, NotebooksSearchResult } from './notebooks.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createNotebookPost, deleteNotebookPost, getNotebookPost, listNotebooksPost, updateNotebookPost } from './notebooks.post.js'
import { preCreateNotebook, preNotebookId, preListNotebooks, preUpdateNotebook } from './notebooks.pre.js'
import { deleteNotebook, findNotebook, insertNotebook, listNotebooks, updateNotebook } from './notebooks.repository.js'
import type { ListNotebooksInput, Notebook, NotebookAttributes, NotebookIdInput, NotebookList, UpdateNotebookInput } from './notebooks.schemas.js'

function canAccess(principal: Principal | null, notebook: Notebook): principal is Principal {
  return principal !== null && (notebook.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Notebook not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     NotebookInput:
 *       type: object
 *       required: [name, sortBy, sortOrderDir, isPinLocked, sortOrder, isEncrypted]
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 255
 *           description: "Notebook title in plaintext or ciphertext"
 *         icon:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Optional vector icon key"
 *         color:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional swatch color"
 *         sortBy:
 *           type: string
 *           maxLength: 32
 *           description: "Remembered sort field: updated_at, created_at, or title"
 *         sortOrderDir:
 *           type: string
 *           maxLength: 32
 *           description: "Remembered sort direction: asc or desc"
 *         isPinLocked:
 *           type: boolean
 *           description: "Whether local 4-digit PIN protection is enabled"
 *         pinHash:
 *           type: [string, 'null']
 *           maxLength: 128
 *           description: "Optional salted hash of the local notebook PIN"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Sidebar order"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether name is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     NotebookChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 255
 *           description: "Notebook title in plaintext or ciphertext"
 *         icon:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Optional vector icon key"
 *         color:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Optional swatch color"
 *         sortBy:
 *           type: string
 *           maxLength: 32
 *           description: "Remembered sort field: updated_at, created_at, or title"
 *         sortOrderDir:
 *           type: string
 *           maxLength: 32
 *           description: "Remembered sort direction: asc or desc"
 *         isPinLocked:
 *           type: boolean
 *           description: "Whether local 4-digit PIN protection is enabled"
 *         pinHash:
 *           type: [string, 'null']
 *           maxLength: 128
 *           description: "Optional salted hash of the local notebook PIN"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Sidebar order"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether name is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     Notebook:
 *       allOf:
 *         - $ref: '#/components/schemas/NotebookInput'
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
 *     NotebookList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Notebook'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('notebooks')
export class NotebooksController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListNotebooksInput, Notebook[], NotebookList> = {
    name: 'notebooks.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'notebook', action: 'read' } },
    pre: preListNotebooks,
    controller: (context) => this.listNotebooks(context),
    post: listNotebooksPost
  }

  private readonly getOperation: OperationDefinition<NotebookIdInput, Notebook, Notebook> = {
    name: 'notebooks.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'notebook', action: 'read' } },
    pre: preNotebookId,
    controller: (context) => this.getNotebook(context),
    post: getNotebookPost
  }

  private readonly createOperation: OperationDefinition<NotebookAttributes, Notebook, Notebook> = {
    name: 'notebooks.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'notebook', action: 'create' } },
    pre: preCreateNotebook,
    controller: (context) => this.createNotebook(context),
    post: createNotebookPost
  }

  private readonly updateOperation: OperationDefinition<UpdateNotebookInput, Notebook, Notebook> = {
    name: 'notebooks.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'notebook', action: 'update' } },
    pre: preUpdateNotebook,
    controller: (context) => this.updateNotebook(context),
    post: updateNotebookPost
  }

  private readonly deleteOperation: OperationDefinition<NotebookIdInput, Notebook, null> = {
    name: 'notebooks.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'notebook', action: 'delete' } },
    pre: preNotebookId,
    controller: (context) => this.deleteNotebook(context),
    post: deleteNotebookPost
  }

  /**
   * @openapi
   * /notebooks:
   *   get:
   *     tags: [Notebooks]
   *     summary: List notebooks visible to the caller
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
   *         description: A page of notebooks
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/NotebookList'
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
   * /notebooks:
   *   post:
   *     tags: [Notebooks]
   *     summary: Create a notebook
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/NotebookInput'
   *     responses:
   *       201:
   *         description: The created notebook
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Notebook'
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

  private readonly searchOperation: OperationDefinition<SearchNotebooksInput, NotebooksSearchResult, NotebooksSearchResult> = {
    name: 'notebooks.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'notebook', action: 'read' } },
    pre: preSearchNotebooks,
    controller: (context) => this.searchNotebooks(context),
    post: searchNotebooksPost
  }

  /**
   * @openapi
   * /notebooks/search:
   *   get:
   *     tags: [Notebooks]
   *     summary: Search notebooks with filtered facets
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
   *         name: color
   *         schema:
   *           type: string
   *       - in: query
   *         name: sortBy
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
   *                         $ref: '#/components/schemas/Notebook'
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

  private async searchNotebooks(context: ControllerContext<SearchNotebooksInput>): Promise<ControllerResult<NotebooksSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchNotebooks(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /notebooks/{id}:
   *   get:
   *     tags: [Notebooks]
   *     summary: Fetch one notebook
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
   *         description: The notebook
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Notebook'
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
   * /notebooks/{id}:
   *   patch:
   *     tags: [Notebooks]
   *     summary: Update a notebook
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
   *             $ref: '#/components/schemas/NotebookChanges'
   *     responses:
   *       200:
   *         description: The updated notebook
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Notebook'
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
   * /notebooks/{id}:
   *   delete:
   *     tags: [Notebooks]
   *     summary: Delete a notebook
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
   *         description: The notebook was deleted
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

  private async listNotebooks(context: ControllerContext<ListNotebooksInput>): Promise<ControllerResult<Notebook[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listNotebooks(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getNotebook(context: ControllerContext<NotebookIdInput>): Promise<ControllerResult<Notebook>> {
    const existing = await findNotebook(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createNotebook(context: ControllerContext<NotebookAttributes>): Promise<ControllerResult<Notebook>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const notebook: Notebook = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertNotebook(context.db, notebook)
    return controllerOk(notebook)
  }

  private async updateNotebook(context: ControllerContext<UpdateNotebookInput>): Promise<ControllerResult<Notebook>> {
    const existing = await findNotebook(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateNotebook(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteNotebook(context: ControllerContext<NotebookIdInput>): Promise<ControllerResult<Notebook>> {
    const existing = await findNotebook(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteNotebook(context.db, existing.id)
    return controllerOk(existing)
  }
}
