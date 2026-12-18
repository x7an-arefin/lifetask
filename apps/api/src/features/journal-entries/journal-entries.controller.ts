import { preSearchJournalEntries } from './journal-entries.pre.js'
import { searchJournalEntriesPost } from './journal-entries.post.js'
import { searchJournalEntries } from './journal-entries.repository.js'
import type { SearchJournalEntriesInput, JournalEntriesSearchResult } from './journal-entries.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createJournalEntryPost, deleteJournalEntryPost, getJournalEntryPost, listJournalEntriesPost, updateJournalEntryPost } from './journal-entries.post.js'
import { preCreateJournalEntry, preJournalEntryId, preListJournalEntries, preUpdateJournalEntry } from './journal-entries.pre.js'
import { deleteJournalEntry, findJournalEntry, insertJournalEntry, listJournalEntries, updateJournalEntry } from './journal-entries.repository.js'
import type { ListJournalEntriesInput, JournalEntry, JournalEntryAttributes, JournalEntryIdInput, JournalEntryList, UpdateJournalEntryInput } from './journal-entries.schemas.js'

function canAccess(principal: Principal | null, journalEntry: JournalEntry): principal is Principal {
  return principal !== null && (journalEntry.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Journal entry not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     JournalEntryInput:
 *       type: object
 *       required: [entryDate, yearMonth, year, content, isHappyMemory, wordCount, isEncrypted]
 *       properties:
 *         entryDate:
 *           type: string
 *           maxLength: 32
 *           description: "Journal date in YYYY-MM-DD format"
 *         yearMonth:
 *           type: string
 *           maxLength: 32
 *           description: "Month archive key in YYYY-MM format"
 *         year:
 *           type: string
 *           maxLength: 32
 *           description: "Year archive key in YYYY format for happy memories facets"
 *         title:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Optional heading or ciphertext"
 *         content:
 *           type: string
 *           maxLength: 100000
 *           description: "Daily reflection Markdown or E2EE ciphertext"
 *         isHappyMemory:
 *           type: boolean
 *           description: "Highlights this entry in the Happy Memories archive"
 *         happyMemoryExcerpt:
 *           type: [string, 'null']
 *           maxLength: 1000
 *           description: "Short cherished excerpt or ciphertext"
 *         templateId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional Journal Template UUID used to initialize this entry"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "manual, quick_note, zapier, shortcuts, or api"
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
 *           description: "Whether text fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     JournalEntryChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         entryDate:
 *           type: string
 *           maxLength: 32
 *           description: "Journal date in YYYY-MM-DD format"
 *         yearMonth:
 *           type: string
 *           maxLength: 32
 *           description: "Month archive key in YYYY-MM format"
 *         year:
 *           type: string
 *           maxLength: 32
 *           description: "Year archive key in YYYY format for happy memories facets"
 *         title:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Optional heading or ciphertext"
 *         content:
 *           type: string
 *           maxLength: 100000
 *           description: "Daily reflection Markdown or E2EE ciphertext"
 *         isHappyMemory:
 *           type: boolean
 *           description: "Highlights this entry in the Happy Memories archive"
 *         happyMemoryExcerpt:
 *           type: [string, 'null']
 *           maxLength: 1000
 *           description: "Short cherished excerpt or ciphertext"
 *         templateId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional Journal Template UUID used to initialize this entry"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "manual, quick_note, zapier, shortcuts, or api"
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
 *           description: "Whether text fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     JournalEntry:
 *       allOf:
 *         - $ref: '#/components/schemas/JournalEntryInput'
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
 *     JournalEntryList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/JournalEntry'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('journal-entries')
export class JournalEntriesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListJournalEntriesInput, JournalEntry[], JournalEntryList> = {
    name: 'journal-entries.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'journalEntry', action: 'read' } },
    pre: preListJournalEntries,
    controller: (context) => this.listJournalEntries(context),
    post: listJournalEntriesPost
  }

  private readonly getOperation: OperationDefinition<JournalEntryIdInput, JournalEntry, JournalEntry> = {
    name: 'journal-entries.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'journalEntry', action: 'read' } },
    pre: preJournalEntryId,
    controller: (context) => this.getJournalEntry(context),
    post: getJournalEntryPost
  }

  private readonly createOperation: OperationDefinition<JournalEntryAttributes, JournalEntry, JournalEntry> = {
    name: 'journal-entries.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'journalEntry', action: 'create' } },
    pre: preCreateJournalEntry,
    controller: (context) => this.createJournalEntry(context),
    post: createJournalEntryPost
  }

  private readonly updateOperation: OperationDefinition<UpdateJournalEntryInput, JournalEntry, JournalEntry> = {
    name: 'journal-entries.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'journalEntry', action: 'update' } },
    pre: preUpdateJournalEntry,
    controller: (context) => this.updateJournalEntry(context),
    post: updateJournalEntryPost
  }

  private readonly deleteOperation: OperationDefinition<JournalEntryIdInput, JournalEntry, null> = {
    name: 'journal-entries.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'journalEntry', action: 'delete' } },
    pre: preJournalEntryId,
    controller: (context) => this.deleteJournalEntry(context),
    post: deleteJournalEntryPost
  }

  /**
   * @openapi
   * /journal-entries:
   *   get:
   *     tags: [Journal entries]
   *     summary: List journal entries visible to the caller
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
   *         description: A page of journal entries
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/JournalEntryList'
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
   * /journal-entries:
   *   post:
   *     tags: [Journal entries]
   *     summary: Create a journal entry
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/JournalEntryInput'
   *     responses:
   *       201:
   *         description: The created journal entry
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/JournalEntry'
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

  private readonly searchOperation: OperationDefinition<SearchJournalEntriesInput, JournalEntriesSearchResult, JournalEntriesSearchResult> = {
    name: 'journal-entries.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'journalEntry', action: 'read' } },
    pre: preSearchJournalEntries,
    controller: (context) => this.searchJournalEntries(context),
    post: searchJournalEntriesPost
  }

  /**
   * @openapi
   * /journal-entries/search:
   *   get:
   *     tags: [Journal entries]
   *     summary: Search journal entries with filtered facets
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
   *           enum: [entryDate, wordCount, createdAt, updatedAt]
   *           default: entryDate
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: entryDate
   *         schema:
   *           type: string
   *       - in: query
   *         name: yearMonth
   *         schema:
   *           type: string
   *       - in: query
   *         name: year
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
   *                         $ref: '#/components/schemas/JournalEntry'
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

  private async searchJournalEntries(context: ControllerContext<SearchJournalEntriesInput>): Promise<ControllerResult<JournalEntriesSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchJournalEntries(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /journal-entries/{id}:
   *   get:
   *     tags: [Journal entries]
   *     summary: Fetch one journal entry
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
   *         description: The journal entry
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/JournalEntry'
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
   * /journal-entries/{id}:
   *   patch:
   *     tags: [Journal entries]
   *     summary: Update a journal entry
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
   *             $ref: '#/components/schemas/JournalEntryChanges'
   *     responses:
   *       200:
   *         description: The updated journal entry
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/JournalEntry'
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
   * /journal-entries/{id}:
   *   delete:
   *     tags: [Journal entries]
   *     summary: Delete a journal entry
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
   *         description: The journal entry was deleted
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

  private async listJournalEntries(context: ControllerContext<ListJournalEntriesInput>): Promise<ControllerResult<JournalEntry[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listJournalEntries(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getJournalEntry(context: ControllerContext<JournalEntryIdInput>): Promise<ControllerResult<JournalEntry>> {
    const existing = await findJournalEntry(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createJournalEntry(context: ControllerContext<JournalEntryAttributes>): Promise<ControllerResult<JournalEntry>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const journalEntry: JournalEntry = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertJournalEntry(context.db, journalEntry)
    return controllerOk(journalEntry)
  }

  private async updateJournalEntry(context: ControllerContext<UpdateJournalEntryInput>): Promise<ControllerResult<JournalEntry>> {
    const existing = await findJournalEntry(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateJournalEntry(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteJournalEntry(context: ControllerContext<JournalEntryIdInput>): Promise<ControllerResult<JournalEntry>> {
    const existing = await findJournalEntry(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteJournalEntry(context.db, existing.id)
    return controllerOk(existing)
  }
}
