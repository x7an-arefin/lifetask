import { preSearchNotes } from './notes.pre.js'
import { searchNotesPost } from './notes.post.js'
import { searchNotes } from './notes.repository.js'
import type { SearchNotesInput, NotesSearchResult } from './notes.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createNotePost, deleteNotePost, getNotePost, listNotesPost, updateNotePost } from './notes.post.js'
import { preCreateNote, preNoteId, preListNotes, preUpdateNote } from './notes.pre.js'
import { deleteNote, findNote, insertNote, listNotes, updateNote } from './notes.repository.js'
import type { ListNotesInput, Note, NoteAttributes, NoteIdInput, NoteList, UpdateNoteInput } from './notes.schemas.js'

function canAccess(principal: Principal | null, note: Note): principal is Principal {
  return principal !== null && (note.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Note not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     NoteInput:
 *       type: object
 *       required: [title, content, isPinned, isTemplate, isArchived, wordCount, isEncrypted]
 *       properties:
 *         notebookId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional Notebook UUID; null means All notebooks uncategorized"
 *         title:
 *           type: string
 *           maxLength: 1000
 *           description: "Note heading in plaintext or E2EE ciphertext"
 *         content:
 *           type: string
 *           maxLength: 100000
 *           description: "Rich Markdown content or E2EE ciphertext"
 *         tagsJson:
 *           type: [string, 'null']
 *           maxLength: 2000
 *           description: "JSON array of tag strings"
 *         isPinned:
 *           type: boolean
 *           description: "Pinned notes stay at the top of the notebook"
 *         isTemplate:
 *           type: boolean
 *           description: "Marks this note as a reusable template"
 *         isArchived:
 *           type: boolean
 *           description: "Whether the note is archived"
 *         calendarEventId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Linked Calendar Event UUID for meeting notes"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "manual, quick_note, calendar_event, template, zapier, shortcuts, or api"
 *         sourceId:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "External deduplication identifier"
 *         wordCount:
 *           type: integer
 *           minimum: 0
 *           description: "Word count metadata"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether title and content are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     NoteChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         notebookId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional Notebook UUID; null means All notebooks uncategorized"
 *         title:
 *           type: string
 *           maxLength: 1000
 *           description: "Note heading in plaintext or E2EE ciphertext"
 *         content:
 *           type: string
 *           maxLength: 100000
 *           description: "Rich Markdown content or E2EE ciphertext"
 *         tagsJson:
 *           type: [string, 'null']
 *           maxLength: 2000
 *           description: "JSON array of tag strings"
 *         isPinned:
 *           type: boolean
 *           description: "Pinned notes stay at the top of the notebook"
 *         isTemplate:
 *           type: boolean
 *           description: "Marks this note as a reusable template"
 *         isArchived:
 *           type: boolean
 *           description: "Whether the note is archived"
 *         calendarEventId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Linked Calendar Event UUID for meeting notes"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "manual, quick_note, calendar_event, template, zapier, shortcuts, or api"
 *         sourceId:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "External deduplication identifier"
 *         wordCount:
 *           type: integer
 *           minimum: 0
 *           description: "Word count metadata"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether title and content are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     Note:
 *       allOf:
 *         - $ref: '#/components/schemas/NoteInput'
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
 *     NoteList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Note'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('notes')
export class NotesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListNotesInput, Note[], NoteList> = {
    name: 'notes.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'note', action: 'read' } },
    pre: preListNotes,
    controller: (context) => this.listNotes(context),
    post: listNotesPost
  }

  private readonly getOperation: OperationDefinition<NoteIdInput, Note, Note> = {
    name: 'notes.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'note', action: 'read' } },
    pre: preNoteId,
    controller: (context) => this.getNote(context),
    post: getNotePost
  }

  private readonly createOperation: OperationDefinition<NoteAttributes, Note, Note> = {
    name: 'notes.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'note', action: 'create' } },
    pre: preCreateNote,
    controller: (context) => this.createNote(context),
    post: createNotePost
  }

  private readonly updateOperation: OperationDefinition<UpdateNoteInput, Note, Note> = {
    name: 'notes.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'note', action: 'update' } },
    pre: preUpdateNote,
    controller: (context) => this.updateNote(context),
    post: updateNotePost
  }

  private readonly deleteOperation: OperationDefinition<NoteIdInput, Note, null> = {
    name: 'notes.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'note', action: 'delete' } },
    pre: preNoteId,
    controller: (context) => this.deleteNote(context),
    post: deleteNotePost
  }

  /**
   * @openapi
   * /notes:
   *   get:
   *     tags: [Notes]
   *     summary: List notes visible to the caller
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
   *         description: A page of notes
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/NoteList'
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
   * /notes:
   *   post:
   *     tags: [Notes]
   *     summary: Create a note
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/NoteInput'
   *     responses:
   *       201:
   *         description: The created note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Note'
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

  private readonly searchOperation: OperationDefinition<SearchNotesInput, NotesSearchResult, NotesSearchResult> = {
    name: 'notes.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'note', action: 'read' } },
    pre: preSearchNotes,
    controller: (context) => this.searchNotes(context),
    post: searchNotesPost
  }

  /**
   * @openapi
   * /notes/search:
   *   get:
   *     tags: [Notes]
   *     summary: Search notes with filtered facets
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
   *           enum: [title, wordCount, createdAt, updatedAt]
   *           default: title
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: notebookId
   *         schema:
   *           type: string
   *       - in: query
   *         name: source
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
   *                         $ref: '#/components/schemas/Note'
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

  private async searchNotes(context: ControllerContext<SearchNotesInput>): Promise<ControllerResult<NotesSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchNotes(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /notes/{id}:
   *   get:
   *     tags: [Notes]
   *     summary: Fetch one note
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
   *         description: The note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Note'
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
   * /notes/{id}:
   *   patch:
   *     tags: [Notes]
   *     summary: Update a note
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
   *             $ref: '#/components/schemas/NoteChanges'
   *     responses:
   *       200:
   *         description: The updated note
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Note'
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
   * /notes/{id}:
   *   delete:
   *     tags: [Notes]
   *     summary: Delete a note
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
   *         description: The note was deleted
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

  private async listNotes(context: ControllerContext<ListNotesInput>): Promise<ControllerResult<Note[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listNotes(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getNote(context: ControllerContext<NoteIdInput>): Promise<ControllerResult<Note>> {
    const existing = await findNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createNote(context: ControllerContext<NoteAttributes>): Promise<ControllerResult<Note>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const note: Note = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertNote(context.db, note)
    return controllerOk(note)
  }

  private async updateNote(context: ControllerContext<UpdateNoteInput>): Promise<ControllerResult<Note>> {
    const existing = await findNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateNote(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteNote(context: ControllerContext<NoteIdInput>): Promise<ControllerResult<Note>> {
    const existing = await findNote(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteNote(context.db, existing.id)
    return controllerOk(existing)
  }
}
