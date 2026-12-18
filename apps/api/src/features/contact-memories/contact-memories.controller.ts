import { preSearchContactMemories } from './contact-memories.pre.js'
import { searchContactMemoriesPost } from './contact-memories.post.js'
import { searchContactMemories } from './contact-memories.repository.js'
import type { SearchContactMemoriesInput, ContactMemoriesSearchResult } from './contact-memories.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createContactMemoryPost, deleteContactMemoryPost, getContactMemoryPost, listContactMemoriesPost, updateContactMemoryPost } from './contact-memories.post.js'
import { preCreateContactMemory, preContactMemoryId, preListContactMemories, preUpdateContactMemory } from './contact-memories.pre.js'
import { deleteContactMemory, findContactMemory, insertContactMemory, listContactMemories, updateContactMemory } from './contact-memories.repository.js'
import type { ListContactMemoriesInput, ContactMemory, ContactMemoryAttributes, ContactMemoryIdInput, ContactMemoryList, UpdateContactMemoryInput } from './contact-memories.schemas.js'

function canAccess(principal: Principal | null, contactMemory: ContactMemory): principal is Principal {
  return principal !== null && (contactMemory.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Contact memory not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     ContactMemoryInput:
 *       type: object
 *       required: [contactId, memoryDate, kind, content, isHappyMemory, isEncrypted]
 *       properties:
 *         contactId:
 *           type: string
 *           maxLength: 36
 *           description: "Owning Contact UUID"
 *         memoryDate:
 *           type: string
 *           maxLength: 32
 *           description: "Date of interaction or memory in YYYY-MM-DD format"
 *         kind:
 *           type: string
 *           maxLength: 32
 *           description: "memory, note, checkin, or gift"
 *         content:
 *           type: string
 *           maxLength: 50000
 *           description: "Conversation highlight or shared memory text or ciphertext"
 *         isHappyMemory:
 *           type: boolean
 *           description: "Whether highlighted as a happy memory"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether content is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     ContactMemoryChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         contactId:
 *           type: string
 *           maxLength: 36
 *           description: "Owning Contact UUID"
 *         memoryDate:
 *           type: string
 *           maxLength: 32
 *           description: "Date of interaction or memory in YYYY-MM-DD format"
 *         kind:
 *           type: string
 *           maxLength: 32
 *           description: "memory, note, checkin, or gift"
 *         content:
 *           type: string
 *           maxLength: 50000
 *           description: "Conversation highlight or shared memory text or ciphertext"
 *         isHappyMemory:
 *           type: boolean
 *           description: "Whether highlighted as a happy memory"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether content is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     ContactMemory:
 *       allOf:
 *         - $ref: '#/components/schemas/ContactMemoryInput'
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
 *     ContactMemoryList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/ContactMemory'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('contact-memories')
export class ContactMemoriesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListContactMemoriesInput, ContactMemory[], ContactMemoryList> = {
    name: 'contact-memories.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'contactMemory', action: 'read' } },
    pre: preListContactMemories,
    controller: (context) => this.listContactMemories(context),
    post: listContactMemoriesPost
  }

  private readonly getOperation: OperationDefinition<ContactMemoryIdInput, ContactMemory, ContactMemory> = {
    name: 'contact-memories.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'contactMemory', action: 'read' } },
    pre: preContactMemoryId,
    controller: (context) => this.getContactMemory(context),
    post: getContactMemoryPost
  }

  private readonly createOperation: OperationDefinition<ContactMemoryAttributes, ContactMemory, ContactMemory> = {
    name: 'contact-memories.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'contactMemory', action: 'create' } },
    pre: preCreateContactMemory,
    controller: (context) => this.createContactMemory(context),
    post: createContactMemoryPost
  }

  private readonly updateOperation: OperationDefinition<UpdateContactMemoryInput, ContactMemory, ContactMemory> = {
    name: 'contact-memories.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'contactMemory', action: 'update' } },
    pre: preUpdateContactMemory,
    controller: (context) => this.updateContactMemory(context),
    post: updateContactMemoryPost
  }

  private readonly deleteOperation: OperationDefinition<ContactMemoryIdInput, ContactMemory, null> = {
    name: 'contact-memories.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'contactMemory', action: 'delete' } },
    pre: preContactMemoryId,
    controller: (context) => this.deleteContactMemory(context),
    post: deleteContactMemoryPost
  }

  /**
   * @openapi
   * /contact-memories:
   *   get:
   *     tags: [Contact memories]
   *     summary: List contact memories visible to the caller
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
   *         description: A page of contact memories
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/ContactMemoryList'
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
   * /contact-memories:
   *   post:
   *     tags: [Contact memories]
   *     summary: Create a contact memory
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/ContactMemoryInput'
   *     responses:
   *       201:
   *         description: The created contact memory
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/ContactMemory'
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

  private readonly searchOperation: OperationDefinition<SearchContactMemoriesInput, ContactMemoriesSearchResult, ContactMemoriesSearchResult> = {
    name: 'contact-memories.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'contactMemory', action: 'read' } },
    pre: preSearchContactMemories,
    controller: (context) => this.searchContactMemories(context),
    post: searchContactMemoriesPost
  }

  /**
   * @openapi
   * /contact-memories/search:
   *   get:
   *     tags: [Contact memories]
   *     summary: Search contact memories with filtered facets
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
   *           enum: [memoryDate, createdAt, updatedAt]
   *           default: memoryDate
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: contactId
   *         schema:
   *           type: string
   *       - in: query
   *         name: kind
   *         schema:
   *           type: string
   *       - in: query
   *         name: memoryDate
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
   *                         $ref: '#/components/schemas/ContactMemory'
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

  private async searchContactMemories(context: ControllerContext<SearchContactMemoriesInput>): Promise<ControllerResult<ContactMemoriesSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchContactMemories(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /contact-memories/{id}:
   *   get:
   *     tags: [Contact memories]
   *     summary: Fetch one contact memory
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
   *         description: The contact memory
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/ContactMemory'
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
   * /contact-memories/{id}:
   *   patch:
   *     tags: [Contact memories]
   *     summary: Update a contact memory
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
   *             $ref: '#/components/schemas/ContactMemoryChanges'
   *     responses:
   *       200:
   *         description: The updated contact memory
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/ContactMemory'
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
   * /contact-memories/{id}:
   *   delete:
   *     tags: [Contact memories]
   *     summary: Delete a contact memory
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
   *         description: The contact memory was deleted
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

  private async listContactMemories(context: ControllerContext<ListContactMemoriesInput>): Promise<ControllerResult<ContactMemory[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listContactMemories(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getContactMemory(context: ControllerContext<ContactMemoryIdInput>): Promise<ControllerResult<ContactMemory>> {
    const existing = await findContactMemory(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createContactMemory(context: ControllerContext<ContactMemoryAttributes>): Promise<ControllerResult<ContactMemory>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const contactMemory: ContactMemory = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertContactMemory(context.db, contactMemory)
    return controllerOk(contactMemory)
  }

  private async updateContactMemory(context: ControllerContext<UpdateContactMemoryInput>): Promise<ControllerResult<ContactMemory>> {
    const existing = await findContactMemory(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateContactMemory(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteContactMemory(context: ControllerContext<ContactMemoryIdInput>): Promise<ControllerResult<ContactMemory>> {
    const existing = await findContactMemory(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteContactMemory(context.db, existing.id)
    return controllerOk(existing)
  }
}
