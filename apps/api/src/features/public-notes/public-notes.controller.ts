import { preSearchPublicNotes } from './public-notes.pre.js'
import { searchPublicNotesPost } from './public-notes.post.js'
import { searchPublicNotes } from './public-notes.repository.js'
import type { SearchPublicNotesInput, PublicNotesSearchResult } from './public-notes.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createPublicNotePost, deletePublicNotePost, getPublicNotePost, listPublicNotesPost, updatePublicNotePost } from './public-notes.post.js'
import { preCreatePublicNote, prePublicNoteId, preListPublicNotes, preUpdatePublicNote } from './public-notes.pre.js'
import { deletePublicNote, findPublicNote, insertPublicNote, listPublicNotes, updatePublicNote } from './public-notes.repository.js'
import type { ListPublicNotesInput, PublicNote, PublicNoteAttributes, PublicNoteIdInput, PublicNoteList, UpdatePublicNoteInput } from './public-notes.schemas.js'

function canAccess(principal: Principal | null, publicNote: PublicNote): principal is Principal {
  return principal !== null && (publicNote.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Public note not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     PublicNoteInput:
 *       type: object
 *       required: [noteId, shareSlug, title, content, isActive, viewCount, publishedAt]
 *       properties:
 *         noteId:
 *           type: string
 *           maxLength: 36
 *           description: "Source private Note UUID"
 *         shareSlug:
 *           type: string
 *           maxLength: 96
 *           description: "Unguessable public URL slug served by GET /shared-notes/{slug}"
 *         title:
 *           type: string
 *           maxLength: 500
 *           description: "Published read-only unencrypted title snapshot"
 *         content:
 *           type: string
 *           maxLength: 100000
 *           description: "Published read-only unencrypted Markdown snapshot"
 *         isActive:
 *           type: boolean
 *           description: "False once revoked by the owner"
 *         expiresAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Optional expiration timestamp in epoch ms"
 *         viewCount:
 *           type: integer
 *           minimum: 0
 *           description: "Counter of public views"
 *         publishedAt:
 *           type: integer
 *           minimum: 0
 *           description: "Publication timestamp in epoch ms"
 *     PublicNoteChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         noteId:
 *           type: string
 *           maxLength: 36
 *           description: "Source private Note UUID"
 *         shareSlug:
 *           type: string
 *           maxLength: 96
 *           description: "Unguessable public URL slug served by GET /shared-notes/{slug}"
 *         title:
 *           type: string
 *           maxLength: 500
 *           description: "Published read-only unencrypted title snapshot"
 *         content:
 *           type: string
 *           maxLength: 100000
 *           description: "Published read-only unencrypted Markdown snapshot"
 *         isActive:
 *           type: boolean
 *           description: "False once revoked by the owner"
 *         expiresAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Optional expiration timestamp in epoch ms"
 *         viewCount:
 *           type: integer
 *           minimum: 0
 *           description: "Counter of public views"
 *         publishedAt:
 *           type: integer
 *           minimum: 0
 *           description: "Publication timestamp in epoch ms"
 *     PublicNote:
 *       allOf:
 *         - $ref: '#/components/schemas/PublicNoteInput'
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
 *     PublicNoteList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/PublicNote'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('public-notes')
export class PublicNotesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListPublicNotesInput, PublicNote[], PublicNoteList> = {
    name: 'public-notes.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'publicNote', action: 'read' } },
    pre: preListPublicNotes,
    controller: (context) => this.listPublicNotes(context),
    post: listPublicNotesPost
  }

  private readonly getOperation: OperationDefinition<PublicNoteIdInput, PublicNote, PublicNote> = {
    name: 'public-notes.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'publicNote', action: 'read' } },
    pre: prePublicNoteId,
    controller: (context) => this.getPublicNote(context),
    post: getPublicNotePost
  }

  private readonly createOperation: OperationDefinition<PublicNoteAttributes, PublicNote, PublicNote> = {
    name: 'public-notes.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'publicNote', action: 'create' } },
    pre: preCreatePublicNote,
    controller: (context) => this.createPublicNote(context),
    post: createPublicNotePost
  }

  private readonly updateOperation: OperationDefinition<UpdatePublicNoteInput, PublicNote, PublicNote> = {
    name: 'public-notes.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'publicNote', action: 'update' } },
    pre: preUpdatePublicNote,
    controller: (context) => this.updatePublicNote(context),
    post: updatePublicNotePost
  }

  private readonly deleteOperation: OperationDefinition<PublicNoteIdInput, PublicNote, null> = {
    name: 'public-notes.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'publicNote', action: 'delete' } },
    pre: prePublicNoteId,
    controller: (context) => this.deletePublicNote(context),
    post: deletePublicNotePost
  }

  /**
   * @openapi
   * /public-notes:
   *   get:
   *     tags: [Public notes]
   *     summary: List public notes visible to the caller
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
   *         description: A page of public notes
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/PublicNoteList'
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
   * /public-notes:
   *   post:
   *     tags: [Public notes]
   *     summary: Create a public note
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/PublicNoteInput'
   *     responses:
   *       201:
   *         description: The created public note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/PublicNote'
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

  private readonly searchOperation: OperationDefinition<SearchPublicNotesInput, PublicNotesSearchResult, PublicNotesSearchResult> = {
    name: 'public-notes.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'publicNote', action: 'read' } },
    pre: preSearchPublicNotes,
    controller: (context) => this.searchPublicNotes(context),
    post: searchPublicNotesPost
  }

  /**
   * @openapi
   * /public-notes/search:
   *   get:
   *     tags: [Public notes]
   *     summary: Search public notes with filtered facets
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
   *           enum: [publishedAt, viewCount, createdAt, updatedAt]
   *           default: publishedAt
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: noteId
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
   *                         $ref: '#/components/schemas/PublicNote'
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

  private async searchPublicNotes(context: ControllerContext<SearchPublicNotesInput>): Promise<ControllerResult<PublicNotesSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchPublicNotes(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /public-notes/{id}:
   *   get:
   *     tags: [Public notes]
   *     summary: Fetch one public note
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
   *         description: The public note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/PublicNote'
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
   * /public-notes/{id}:
   *   patch:
   *     tags: [Public notes]
   *     summary: Update a public note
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
   *             $ref: '#/components/schemas/PublicNoteChanges'
   *     responses:
   *       200:
   *         description: The updated public note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/PublicNote'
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
   * /public-notes/{id}:
   *   delete:
   *     tags: [Public notes]
   *     summary: Delete a public note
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
   *         description: The public note was deleted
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

  private async listPublicNotes(context: ControllerContext<ListPublicNotesInput>): Promise<ControllerResult<PublicNote[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listPublicNotes(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getPublicNote(context: ControllerContext<PublicNoteIdInput>): Promise<ControllerResult<PublicNote>> {
    const existing = await findPublicNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createPublicNote(context: ControllerContext<PublicNoteAttributes>): Promise<ControllerResult<PublicNote>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const publicNote: PublicNote = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertPublicNote(context.db, publicNote)
    return controllerOk(publicNote)
  }

  private async updatePublicNote(context: ControllerContext<UpdatePublicNoteInput>): Promise<ControllerResult<PublicNote>> {
    const existing = await findPublicNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = this.clock.now()
    await updatePublicNote(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deletePublicNote(context: ControllerContext<PublicNoteIdInput>): Promise<ControllerResult<PublicNote>> {
    const existing = await findPublicNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deletePublicNote(context.db, existing.id)
    return controllerOk(existing)
  }
}
