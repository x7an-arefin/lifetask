import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createQuickNotePost, deleteQuickNotePost, getQuickNotePost, listQuickNotesPost, updateQuickNotePost } from './quick-notes.post.js'
import { preCreateQuickNote, preQuickNoteId, preListQuickNotes, preUpdateQuickNote } from './quick-notes.pre.js'
import { deleteQuickNote, findQuickNote, insertQuickNote, listQuickNotes, updateQuickNote } from './quick-notes.repository.js'
import type { ListQuickNotesInput, QuickNote, QuickNoteAttributes, QuickNoteIdInput, QuickNoteList, UpdateQuickNoteInput } from './quick-notes.schemas.js'

function canAccess(principal: Principal | null, quickNote: QuickNote): principal is Principal {
  return principal !== null && (quickNote.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Quick note not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     QuickNoteInput:
 *       type: object
 *       required: [content, revision, isEncrypted]
 *       properties:
 *         content:
 *           type: string
 *           maxLength: 100000
 *           description: "Persistent Markdown scratchpad text or E2EE ciphertext"
 *         lastPromotedTarget:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "note or journal when promoted"
 *         lastPromotedId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "UUID of the created Note or Journal entry"
 *         lastPromotedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Epoch ms of last promotion"
 *         revision:
 *           type: integer
 *           minimum: 1
 *           description: "Monotonic scratchpad revision for live sync"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether content is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     QuickNoteChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         content:
 *           type: string
 *           maxLength: 100000
 *           description: "Persistent Markdown scratchpad text or E2EE ciphertext"
 *         lastPromotedTarget:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "note or journal when promoted"
 *         lastPromotedId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "UUID of the created Note or Journal entry"
 *         lastPromotedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Epoch ms of last promotion"
 *         revision:
 *           type: integer
 *           minimum: 1
 *           description: "Monotonic scratchpad revision for live sync"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether content is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     QuickNote:
 *       allOf:
 *         - $ref: '#/components/schemas/QuickNoteInput'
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
 *     QuickNoteList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/QuickNote'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('quick-notes')
export class QuickNotesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListQuickNotesInput, QuickNote[], QuickNoteList> = {
    name: 'quick-notes.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'quickNote', action: 'read' } },
    pre: preListQuickNotes,
    controller: (context) => this.listQuickNotes(context),
    post: listQuickNotesPost
  }

  private readonly getOperation: OperationDefinition<QuickNoteIdInput, QuickNote, QuickNote> = {
    name: 'quick-notes.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'quickNote', action: 'read' } },
    pre: preQuickNoteId,
    controller: (context) => this.getQuickNote(context),
    post: getQuickNotePost
  }

  private readonly createOperation: OperationDefinition<QuickNoteAttributes, QuickNote, QuickNote> = {
    name: 'quick-notes.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'quickNote', action: 'create' } },
    pre: preCreateQuickNote,
    controller: (context) => this.createQuickNote(context),
    post: createQuickNotePost
  }

  private readonly updateOperation: OperationDefinition<UpdateQuickNoteInput, QuickNote, QuickNote> = {
    name: 'quick-notes.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'quickNote', action: 'update' } },
    pre: preUpdateQuickNote,
    controller: (context) => this.updateQuickNote(context),
    post: updateQuickNotePost
  }

  private readonly deleteOperation: OperationDefinition<QuickNoteIdInput, QuickNote, null> = {
    name: 'quick-notes.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'quickNote', action: 'delete' } },
    pre: preQuickNoteId,
    controller: (context) => this.deleteQuickNote(context),
    post: deleteQuickNotePost
  }

  /**
   * @openapi
   * /quick-notes:
   *   get:
   *     tags: [Quick notes]
   *     summary: List quick notes visible to the caller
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
   *         description: A page of quick notes
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/QuickNoteList'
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
   * /quick-notes:
   *   post:
   *     tags: [Quick notes]
   *     summary: Create a quick note
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/QuickNoteInput'
   *     responses:
   *       201:
   *         description: The created quick note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/QuickNote'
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
   * /quick-notes/{id}:
   *   get:
   *     tags: [Quick notes]
   *     summary: Fetch one quick note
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
   *         description: The quick note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/QuickNote'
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
   * /quick-notes/{id}:
   *   patch:
   *     tags: [Quick notes]
   *     summary: Update a quick note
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
   *             $ref: '#/components/schemas/QuickNoteChanges'
   *     responses:
   *       200:
   *         description: The updated quick note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/QuickNote'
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
   * /quick-notes/{id}:
   *   delete:
   *     tags: [Quick notes]
   *     summary: Delete a quick note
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
   *         description: The quick note was deleted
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

  private async listQuickNotes(context: ControllerContext<ListQuickNotesInput>): Promise<ControllerResult<QuickNote[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listQuickNotes(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getQuickNote(context: ControllerContext<QuickNoteIdInput>): Promise<ControllerResult<QuickNote>> {
    const existing = await findQuickNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createQuickNote(context: ControllerContext<QuickNoteAttributes>): Promise<ControllerResult<QuickNote>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const quickNote: QuickNote = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertQuickNote(context.db, quickNote)
    return controllerOk(quickNote)
  }

  private async updateQuickNote(context: ControllerContext<UpdateQuickNoteInput>): Promise<ControllerResult<QuickNote>> {
    const existing = await findQuickNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    const changes = { ...context.input.changes }
    if (changes.revision !== undefined && changes.revision !== existing.revision + 1) {
      return controllerFail('CONFLICT', 'Quick note changed on another device', 409)
    }
    if (changes.content !== undefined) changes.revision = existing.revision + 1
    if (!await updateQuickNote(context.db, existing.id, changes, now, existing.revision)) {
      return controllerFail('CONFLICT', 'Quick note changed on another device', 409)
    }
    return controllerOk({ ...existing, ...withoutUndefined(changes), updatedAt: now })
  }

  private async deleteQuickNote(context: ControllerContext<QuickNoteIdInput>): Promise<ControllerResult<QuickNote>> {
    const existing = await findQuickNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteQuickNote(context.db, existing.id)
    return controllerOk(existing)
  }
}
