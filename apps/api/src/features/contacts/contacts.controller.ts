import { preSearchContacts } from './contacts.pre.js'
import { searchContactsPost } from './contacts.post.js'
import { searchContacts } from './contacts.repository.js'
import type { SearchContactsInput, ContactsSearchResult } from './contacts.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createContactPost, deleteContactPost, getContactPost, listContactsPost, updateContactPost } from './contacts.post.js'
import { preCreateContact, preContactId, preListContacts, preUpdateContact } from './contacts.pre.js'
import { deleteContact, findContact, insertContact, listContacts, updateContact } from './contacts.repository.js'
import type { ListContactsInput, Contact, ContactAttributes, ContactIdInput, ContactList, UpdateContactInput } from './contacts.schemas.js'

function canAccess(principal: Principal | null, contact: Contact): principal is Principal {
  return principal !== null && (contact.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Contact not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     ContactInput:
 *       type: object
 *       required: [firstName, avatarColor, category, intention, isArchived, isEncrypted]
 *       properties:
 *         firstName:
 *           type: string
 *           maxLength: 255
 *           description: "First name or E2EE ciphertext"
 *         lastName:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "Last name or relationship label such as Sister"
 *         nickname:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "Optional nickname"
 *         avatarFileId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional uploaded file UUID via /files"
 *         avatarColor:
 *           type: string
 *           maxLength: 32
 *           description: "Monogram fallback color swatch"
 *         category:
 *           type: string
 *           maxLength: 64
 *           description: "Relationship group such as family, close_friends, casual_friends, colleagues"
 *         intention:
 *           type: string
 *           maxLength: 32
 *           description: "okay_as_it_is, want_to_improve, maintain, or reconnect"
 *         reconnectCadence:
 *           type: [string, 'null']
 *           maxLength: 120
 *           description: "Natural-language cadence such as every week or every 3 months"
 *         reconnectIntervalDays:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 3650
 *           description: "Normalized reconnect interval in days for reminder calculation"
 *         lastConnectedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Last interaction timestamp in epoch ms"
 *         nextReconnectAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Computed next reconnect reminder timestamp in epoch ms"
 *         birthday:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Birthday in YYYY-MM-DD or --MM-DD format"
 *         customFieldsJson:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "JSON array of custom key-value attributes or ciphertext"
 *         isArchived:
 *           type: boolean
 *           description: "Whether the contact is archived"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "manual, zapier, shortcuts, api, or import"
 *         sourceId:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "External deduplication identifier"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether personal fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     ContactChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         firstName:
 *           type: string
 *           maxLength: 255
 *           description: "First name or E2EE ciphertext"
 *         lastName:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "Last name or relationship label such as Sister"
 *         nickname:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "Optional nickname"
 *         avatarFileId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional uploaded file UUID via /files"
 *         avatarColor:
 *           type: string
 *           maxLength: 32
 *           description: "Monogram fallback color swatch"
 *         category:
 *           type: string
 *           maxLength: 64
 *           description: "Relationship group such as family, close_friends, casual_friends, colleagues"
 *         intention:
 *           type: string
 *           maxLength: 32
 *           description: "okay_as_it_is, want_to_improve, maintain, or reconnect"
 *         reconnectCadence:
 *           type: [string, 'null']
 *           maxLength: 120
 *           description: "Natural-language cadence such as every week or every 3 months"
 *         reconnectIntervalDays:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 3650
 *           description: "Normalized reconnect interval in days for reminder calculation"
 *         lastConnectedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Last interaction timestamp in epoch ms"
 *         nextReconnectAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Computed next reconnect reminder timestamp in epoch ms"
 *         birthday:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Birthday in YYYY-MM-DD or --MM-DD format"
 *         customFieldsJson:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "JSON array of custom key-value attributes or ciphertext"
 *         isArchived:
 *           type: boolean
 *           description: "Whether the contact is archived"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "manual, zapier, shortcuts, api, or import"
 *         sourceId:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "External deduplication identifier"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether personal fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     Contact:
 *       allOf:
 *         - $ref: '#/components/schemas/ContactInput'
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
 *     ContactList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Contact'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('contacts')
export class ContactsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListContactsInput, Contact[], ContactList> = {
    name: 'contacts.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'contact', action: 'read' } },
    pre: preListContacts,
    controller: (context) => this.listContacts(context),
    post: listContactsPost
  }

  private readonly getOperation: OperationDefinition<ContactIdInput, Contact, Contact> = {
    name: 'contacts.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'contact', action: 'read' } },
    pre: preContactId,
    controller: (context) => this.getContact(context),
    post: getContactPost
  }

  private readonly createOperation: OperationDefinition<ContactAttributes, Contact, Contact> = {
    name: 'contacts.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'contact', action: 'create' } },
    pre: preCreateContact,
    controller: (context) => this.createContact(context),
    post: createContactPost
  }

  private readonly updateOperation: OperationDefinition<UpdateContactInput, Contact, Contact> = {
    name: 'contacts.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'contact', action: 'update' } },
    pre: preUpdateContact,
    controller: (context) => this.updateContact(context),
    post: updateContactPost
  }

  private readonly deleteOperation: OperationDefinition<ContactIdInput, Contact, null> = {
    name: 'contacts.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'contact', action: 'delete' } },
    pre: preContactId,
    controller: (context) => this.deleteContact(context),
    post: deleteContactPost
  }

  /**
   * @openapi
   * /contacts:
   *   get:
   *     tags: [Contacts]
   *     summary: List contacts visible to the caller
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
   *         description: A page of contacts
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/ContactList'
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
   * /contacts:
   *   post:
   *     tags: [Contacts]
   *     summary: Create a contact
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/ContactInput'
   *     responses:
   *       201:
   *         description: The created contact
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Contact'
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

  private readonly searchOperation: OperationDefinition<SearchContactsInput, ContactsSearchResult, ContactsSearchResult> = {
    name: 'contacts.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'contact', action: 'read' } },
    pre: preSearchContacts,
    controller: (context) => this.searchContacts(context),
    post: searchContactsPost
  }

  /**
   * @openapi
   * /contacts/search:
   *   get:
   *     tags: [Contacts]
   *     summary: Search contacts with filtered facets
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
   *           enum: [nextReconnectAt, lastConnectedAt, firstName, birthday, createdAt, updatedAt]
   *           default: nextReconnectAt
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: category
   *         schema:
   *           type: string
   *       - in: query
   *         name: intention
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
   *                         $ref: '#/components/schemas/Contact'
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

  private async searchContacts(context: ControllerContext<SearchContactsInput>): Promise<ControllerResult<ContactsSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchContacts(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /contacts/{id}:
   *   get:
   *     tags: [Contacts]
   *     summary: Fetch one contact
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
   *         description: The contact
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Contact'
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
   * /contacts/{id}:
   *   patch:
   *     tags: [Contacts]
   *     summary: Update a contact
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
   *             $ref: '#/components/schemas/ContactChanges'
   *     responses:
   *       200:
   *         description: The updated contact
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Contact'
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
   * /contacts/{id}:
   *   delete:
   *     tags: [Contacts]
   *     summary: Delete a contact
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
   *         description: The contact was deleted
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

  private async listContacts(context: ControllerContext<ListContactsInput>): Promise<ControllerResult<Contact[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listContacts(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getContact(context: ControllerContext<ContactIdInput>): Promise<ControllerResult<Contact>> {
    const existing = await findContact(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createContact(context: ControllerContext<ContactAttributes>): Promise<ControllerResult<Contact>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const contact: Contact = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertContact(context.db, contact)
    return controllerOk(contact)
  }

  private async updateContact(context: ControllerContext<UpdateContactInput>): Promise<ControllerResult<Contact>> {
    const existing = await findContact(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateContact(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteContact(context: ControllerContext<ContactIdInput>): Promise<ControllerResult<Contact>> {
    const existing = await findContact(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteContact(context.db, existing.id)
    return controllerOk(existing)
  }
}
