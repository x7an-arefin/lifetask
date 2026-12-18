import { preSearchJournalTemplates } from './journal-templates.pre.js'
import { searchJournalTemplatesPost } from './journal-templates.post.js'
import { searchJournalTemplates } from './journal-templates.repository.js'
import type { SearchJournalTemplatesInput, JournalTemplatesSearchResult } from './journal-templates.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createJournalTemplatePost, deleteJournalTemplatePost, getJournalTemplatePost, listJournalTemplatesPost, updateJournalTemplatePost } from './journal-templates.post.js'
import { preCreateJournalTemplate, preJournalTemplateId, preListJournalTemplates, preUpdateJournalTemplate } from './journal-templates.pre.js'
import { deleteJournalTemplate, findJournalTemplate, insertJournalTemplate, listJournalTemplates, updateJournalTemplate } from './journal-templates.repository.js'
import type { ListJournalTemplatesInput, JournalTemplate, JournalTemplateAttributes, JournalTemplateIdInput, JournalTemplateList, UpdateJournalTemplateInput } from './journal-templates.schemas.js'

function canAccess(principal: Principal | null, journalTemplate: JournalTemplate): principal is Principal {
  return principal !== null && (journalTemplate.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Journal template not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     JournalTemplateInput:
 *       type: object
 *       required: [name, content, isDefault, isEncrypted]
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 255
 *           description: "Template label"
 *         content:
 *           type: string
 *           maxLength: 50000
 *           description: "Daily reflection prompts in Markdown or ciphertext"
 *         isDefault:
 *           type: boolean
 *           description: "Automatically pre-populate new daily entries with this template"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether name and content are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     JournalTemplateChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 255
 *           description: "Template label"
 *         content:
 *           type: string
 *           maxLength: 50000
 *           description: "Daily reflection prompts in Markdown or ciphertext"
 *         isDefault:
 *           type: boolean
 *           description: "Automatically pre-populate new daily entries with this template"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether name and content are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     JournalTemplate:
 *       allOf:
 *         - $ref: '#/components/schemas/JournalTemplateInput'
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
 *     JournalTemplateList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/JournalTemplate'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('journal-templates')
export class JournalTemplatesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListJournalTemplatesInput, JournalTemplate[], JournalTemplateList> = {
    name: 'journal-templates.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'journalTemplate', action: 'read' } },
    pre: preListJournalTemplates,
    controller: (context) => this.listJournalTemplates(context),
    post: listJournalTemplatesPost
  }

  private readonly getOperation: OperationDefinition<JournalTemplateIdInput, JournalTemplate, JournalTemplate> = {
    name: 'journal-templates.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'journalTemplate', action: 'read' } },
    pre: preJournalTemplateId,
    controller: (context) => this.getJournalTemplate(context),
    post: getJournalTemplatePost
  }

  private readonly createOperation: OperationDefinition<JournalTemplateAttributes, JournalTemplate, JournalTemplate> = {
    name: 'journal-templates.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'journalTemplate', action: 'create' } },
    pre: preCreateJournalTemplate,
    controller: (context) => this.createJournalTemplate(context),
    post: createJournalTemplatePost
  }

  private readonly updateOperation: OperationDefinition<UpdateJournalTemplateInput, JournalTemplate, JournalTemplate> = {
    name: 'journal-templates.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'journalTemplate', action: 'update' } },
    pre: preUpdateJournalTemplate,
    controller: (context) => this.updateJournalTemplate(context),
    post: updateJournalTemplatePost
  }

  private readonly deleteOperation: OperationDefinition<JournalTemplateIdInput, JournalTemplate, null> = {
    name: 'journal-templates.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'journalTemplate', action: 'delete' } },
    pre: preJournalTemplateId,
    controller: (context) => this.deleteJournalTemplate(context),
    post: deleteJournalTemplatePost
  }

  /**
   * @openapi
   * /journal-templates:
   *   get:
   *     tags: [Journal templates]
   *     summary: List journal templates visible to the caller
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
   *         description: A page of journal templates
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/JournalTemplateList'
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
   * /journal-templates:
   *   post:
   *     tags: [Journal templates]
   *     summary: Create a journal template
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/JournalTemplateInput'
   *     responses:
   *       201:
   *         description: The created journal template
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/JournalTemplate'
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

  private readonly searchOperation: OperationDefinition<SearchJournalTemplatesInput, JournalTemplatesSearchResult, JournalTemplatesSearchResult> = {
    name: 'journal-templates.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'journalTemplate', action: 'read' } },
    pre: preSearchJournalTemplates,
    controller: (context) => this.searchJournalTemplates(context),
    post: searchJournalTemplatesPost
  }

  /**
   * @openapi
   * /journal-templates/search:
   *   get:
   *     tags: [Journal templates]
   *     summary: Search journal templates with filtered facets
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
   *           enum: [name, createdAt, updatedAt]
   *           default: name
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: name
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
   *                         $ref: '#/components/schemas/JournalTemplate'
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

  private async searchJournalTemplates(context: ControllerContext<SearchJournalTemplatesInput>): Promise<ControllerResult<JournalTemplatesSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchJournalTemplates(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /journal-templates/{id}:
   *   get:
   *     tags: [Journal templates]
   *     summary: Fetch one journal template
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
   *         description: The journal template
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/JournalTemplate'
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
   * /journal-templates/{id}:
   *   patch:
   *     tags: [Journal templates]
   *     summary: Update a journal template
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
   *             $ref: '#/components/schemas/JournalTemplateChanges'
   *     responses:
   *       200:
   *         description: The updated journal template
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/JournalTemplate'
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
   * /journal-templates/{id}:
   *   delete:
   *     tags: [Journal templates]
   *     summary: Delete a journal template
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
   *         description: The journal template was deleted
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

  private async listJournalTemplates(context: ControllerContext<ListJournalTemplatesInput>): Promise<ControllerResult<JournalTemplate[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listJournalTemplates(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getJournalTemplate(context: ControllerContext<JournalTemplateIdInput>): Promise<ControllerResult<JournalTemplate>> {
    const existing = await findJournalTemplate(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createJournalTemplate(context: ControllerContext<JournalTemplateAttributes>): Promise<ControllerResult<JournalTemplate>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const journalTemplate: JournalTemplate = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertJournalTemplate(context.db, journalTemplate)
    return controllerOk(journalTemplate)
  }

  private async updateJournalTemplate(context: ControllerContext<UpdateJournalTemplateInput>): Promise<ControllerResult<JournalTemplate>> {
    const existing = await findJournalTemplate(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateJournalTemplate(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteJournalTemplate(context: ControllerContext<JournalTemplateIdInput>): Promise<ControllerResult<JournalTemplate>> {
    const existing = await findJournalTemplate(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteJournalTemplate(context.db, existing.id)
    return controllerOk(existing)
  }
}
