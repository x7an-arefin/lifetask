import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createUserPreferencePost, deleteUserPreferencePost, getUserPreferencePost, listUserPreferencesPost, updateUserPreferencePost } from './user-preferences.post.js'
import { preCreateUserPreference, preUserPreferenceId, preListUserPreferences, preUpdateUserPreference } from './user-preferences.pre.js'
import { deleteUserPreference, findUserPreference, insertUserPreference, listUserPreferences, updateUserPreference } from './user-preferences.repository.js'
import type { ListUserPreferencesInput, UserPreference, UserPreferenceAttributes, UserPreferenceIdInput, UserPreferenceList, UpdateUserPreferenceInput } from './user-preferences.schemas.js'

function canAccess(principal: Principal | null, userPreference: UserPreference): principal is Principal {
  return principal !== null && (userPreference.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'User preference not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     UserPreferenceInput:
 *       type: object
 *       required: [appearance, lightAccentColor, defaultTaskTimeBlockMinutes, defaultFocusMinutes, wipLimit, highlightNextUrgent, showAreaBadges, timerBellEnabled, extractTaskLinks, dimSidebarWhenIdle, habitGridDensity, moodTimeframe, journalPinLocked, contactsPinLocked, syncMode, weatherUnit, timezone]
 *       properties:
 *         appearance:
 *           type: string
 *           maxLength: 32
 *           description: "dark, light, or system"
 *         lightAccentColor:
 *           type: string
 *           maxLength: 32
 *           description: "Accent color used in light appearance, defaulting to blue"
 *         defaultTaskTimeBlockMinutes:
 *           type: integer
 *           minimum: 5
 *           maximum: 480
 *           description: "Fallback time block length when a task has no estimate"
 *         defaultFocusMinutes:
 *           type: integer
 *           minimum: 1
 *           maximum: 240
 *           description: "Default Pomodoro-lite focus timer duration"
 *         wipLimit:
 *           type: integer
 *           minimum: 0
 *           maximum: 500
 *           description: "Work-in-progress warning threshold; 0 disables the banner"
 *         highlightNextUrgent:
 *           type: boolean
 *           description: "Bold the single highest-urgency task in active lists"
 *         showAreaBadges:
 *           type: boolean
 *           description: "Show task count badges on area menu items"
 *         timerBellEnabled:
 *           type: boolean
 *           description: "Play an audio bell when focus timers finish"
 *         extractTaskLinks:
 *           type: boolean
 *           description: "Automatically surface URLs pasted into task descriptions"
 *         dimSidebarWhenIdle:
 *           type: boolean
 *           description: "Auto-dim areas and goals sidebar when cursor is outside"
 *         habitGridDensity:
 *           type: string
 *           maxLength: 32
 *           description: "small, medium, or large habit matrix tiles"
 *         moodTimeframe:
 *           type: string
 *           maxLength: 32
 *           description: "Selected mood analytics timeframe or none"
 *         journalPinLocked:
 *           type: boolean
 *           description: "Whether Journal is protected by a local 4-digit PIN"
 *         journalPinHash:
 *           type: [string, 'null']
 *           maxLength: 128
 *           description: "Optional salted hash of the Journal PIN"
 *         contactsPinLocked:
 *           type: boolean
 *           description: "Whether Relationships is protected by a local 4-digit PIN"
 *         contactsPinHash:
 *           type: [string, 'null']
 *           maxLength: 128
 *           description: "Optional salted hash of the Relationships PIN"
 *         syncMode:
 *           type: string
 *           maxLength: 32
 *           description: "local_only, self_hosted, or cloud"
 *         syncServerUrl:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Optional self-hosted sync server URL"
 *         weatherLocation:
 *           type: [string, 'null']
 *           maxLength: 120
 *           description: "Optional city label for the top bar weather widget"
 *         weatherUnit:
 *           type: string
 *           maxLength: 32
 *           description: "fahrenheit or celsius"
 *         timezone:
 *           type: string
 *           maxLength: 64
 *           description: "IANA timezone identifier such as UTC or Asia/Dhaka"
 *     UserPreferenceChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         appearance:
 *           type: string
 *           maxLength: 32
 *           description: "dark, light, or system"
 *         lightAccentColor:
 *           type: string
 *           maxLength: 32
 *           description: "Accent color used in light appearance, defaulting to blue"
 *         defaultTaskTimeBlockMinutes:
 *           type: integer
 *           minimum: 5
 *           maximum: 480
 *           description: "Fallback time block length when a task has no estimate"
 *         defaultFocusMinutes:
 *           type: integer
 *           minimum: 1
 *           maximum: 240
 *           description: "Default Pomodoro-lite focus timer duration"
 *         wipLimit:
 *           type: integer
 *           minimum: 0
 *           maximum: 500
 *           description: "Work-in-progress warning threshold; 0 disables the banner"
 *         highlightNextUrgent:
 *           type: boolean
 *           description: "Bold the single highest-urgency task in active lists"
 *         showAreaBadges:
 *           type: boolean
 *           description: "Show task count badges on area menu items"
 *         timerBellEnabled:
 *           type: boolean
 *           description: "Play an audio bell when focus timers finish"
 *         extractTaskLinks:
 *           type: boolean
 *           description: "Automatically surface URLs pasted into task descriptions"
 *         dimSidebarWhenIdle:
 *           type: boolean
 *           description: "Auto-dim areas and goals sidebar when cursor is outside"
 *         habitGridDensity:
 *           type: string
 *           maxLength: 32
 *           description: "small, medium, or large habit matrix tiles"
 *         moodTimeframe:
 *           type: string
 *           maxLength: 32
 *           description: "Selected mood analytics timeframe or none"
 *         journalPinLocked:
 *           type: boolean
 *           description: "Whether Journal is protected by a local 4-digit PIN"
 *         journalPinHash:
 *           type: [string, 'null']
 *           maxLength: 128
 *           description: "Optional salted hash of the Journal PIN"
 *         contactsPinLocked:
 *           type: boolean
 *           description: "Whether Relationships is protected by a local 4-digit PIN"
 *         contactsPinHash:
 *           type: [string, 'null']
 *           maxLength: 128
 *           description: "Optional salted hash of the Relationships PIN"
 *         syncMode:
 *           type: string
 *           maxLength: 32
 *           description: "local_only, self_hosted, or cloud"
 *         syncServerUrl:
 *           type: [string, 'null']
 *           maxLength: 500
 *           description: "Optional self-hosted sync server URL"
 *         weatherLocation:
 *           type: [string, 'null']
 *           maxLength: 120
 *           description: "Optional city label for the top bar weather widget"
 *         weatherUnit:
 *           type: string
 *           maxLength: 32
 *           description: "fahrenheit or celsius"
 *         timezone:
 *           type: string
 *           maxLength: 64
 *           description: "IANA timezone identifier such as UTC or Asia/Dhaka"
 *     UserPreference:
 *       allOf:
 *         - $ref: '#/components/schemas/UserPreferenceInput'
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
 *     UserPreferenceList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/UserPreference'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('user-preferences')
export class UserPreferencesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListUserPreferencesInput, UserPreference[], UserPreferenceList> = {
    name: 'user-preferences.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'userPreference', action: 'read' } },
    pre: preListUserPreferences,
    controller: (context) => this.listUserPreferences(context),
    post: listUserPreferencesPost
  }

  private readonly getOperation: OperationDefinition<UserPreferenceIdInput, UserPreference, UserPreference> = {
    name: 'user-preferences.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'userPreference', action: 'read' } },
    pre: preUserPreferenceId,
    controller: (context) => this.getUserPreference(context),
    post: getUserPreferencePost
  }

  private readonly createOperation: OperationDefinition<UserPreferenceAttributes, UserPreference, UserPreference> = {
    name: 'user-preferences.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'userPreference', action: 'create' } },
    pre: preCreateUserPreference,
    controller: (context) => this.createUserPreference(context),
    post: createUserPreferencePost
  }

  private readonly updateOperation: OperationDefinition<UpdateUserPreferenceInput, UserPreference, UserPreference> = {
    name: 'user-preferences.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'userPreference', action: 'update' } },
    pre: preUpdateUserPreference,
    controller: (context) => this.updateUserPreference(context),
    post: updateUserPreferencePost
  }

  private readonly deleteOperation: OperationDefinition<UserPreferenceIdInput, UserPreference, null> = {
    name: 'user-preferences.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'userPreference', action: 'delete' } },
    pre: preUserPreferenceId,
    controller: (context) => this.deleteUserPreference(context),
    post: deleteUserPreferencePost
  }

  /**
   * @openapi
   * /user-preferences:
   *   get:
   *     tags: [User preferences]
   *     summary: List user preferences visible to the caller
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
   *         description: A page of user preferences
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/UserPreferenceList'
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
   * /user-preferences:
   *   post:
   *     tags: [User preferences]
   *     summary: Create a user preference
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UserPreferenceInput'
   *     responses:
   *       201:
   *         description: The created user preference
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/UserPreference'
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
   * /user-preferences/{id}:
   *   get:
   *     tags: [User preferences]
   *     summary: Fetch one user preference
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
   *         description: The user preference
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/UserPreference'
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
   * /user-preferences/{id}:
   *   patch:
   *     tags: [User preferences]
   *     summary: Update a user preference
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
   *             $ref: '#/components/schemas/UserPreferenceChanges'
   *     responses:
   *       200:
   *         description: The updated user preference
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/UserPreference'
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
   * /user-preferences/{id}:
   *   delete:
   *     tags: [User preferences]
   *     summary: Delete a user preference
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
   *         description: The user preference was deleted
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

  private async listUserPreferences(context: ControllerContext<ListUserPreferencesInput>): Promise<ControllerResult<UserPreference[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listUserPreferences(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getUserPreference(context: ControllerContext<UserPreferenceIdInput>): Promise<ControllerResult<UserPreference>> {
    const existing = await findUserPreference(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createUserPreference(context: ControllerContext<UserPreferenceAttributes>): Promise<ControllerResult<UserPreference>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const userPreference: UserPreference = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertUserPreference(context.db, userPreference)
    return controllerOk(userPreference)
  }

  private async updateUserPreference(context: ControllerContext<UpdateUserPreferenceInput>): Promise<ControllerResult<UserPreference>> {
    const existing = await findUserPreference(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateUserPreference(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteUserPreference(context: ControllerContext<UserPreferenceIdInput>): Promise<ControllerResult<UserPreference>> {
    const existing = await findUserPreference(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteUserPreference(context.db, existing.id)
    return controllerOk(existing)
  }
}
