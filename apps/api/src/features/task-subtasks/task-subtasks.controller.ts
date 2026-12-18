import { preSearchTaskSubtasks } from './task-subtasks.pre.js'
import { searchTaskSubtasksPost } from './task-subtasks.post.js'
import { searchTaskSubtasks } from './task-subtasks.repository.js'
import type { SearchTaskSubtasksInput, TaskSubtasksSearchResult } from './task-subtasks.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createTaskSubtaskPost, deleteTaskSubtaskPost, getTaskSubtaskPost, listTaskSubtasksPost, updateTaskSubtaskPost } from './task-subtasks.post.js'
import { preCreateTaskSubtask, preTaskSubtaskId, preListTaskSubtasks, preUpdateTaskSubtask } from './task-subtasks.pre.js'
import { deleteTaskSubtask, findTaskSubtask, insertTaskSubtask, listTaskSubtasks, updateTaskSubtask } from './task-subtasks.repository.js'
import type { ListTaskSubtasksInput, TaskSubtask, TaskSubtaskAttributes, TaskSubtaskIdInput, TaskSubtaskList, UpdateTaskSubtaskInput } from './task-subtasks.schemas.js'

function canAccess(principal: Principal | null, taskSubtask: TaskSubtask): principal is Principal {
  return principal !== null && (taskSubtask.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Task subtask not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     TaskSubtaskInput:
 *       type: object
 *       required: [taskId, title, isCompleted, sortOrder, isEncrypted]
 *       properties:
 *         taskId:
 *           type: string
 *           maxLength: 36
 *           description: "Parent Task UUID"
 *         parentSubtaskId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional parent subtask UUID for multi-level nesting"
 *         title:
 *           type: string
 *           maxLength: 1000
 *           description: "Subtask checklist text or ciphertext"
 *         isCompleted:
 *           type: boolean
 *           description: "Whether the subtask is checked off"
 *         completedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Completion timestamp in epoch ms"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Order within the parent task or subtask"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether title is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     TaskSubtaskChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         taskId:
 *           type: string
 *           maxLength: 36
 *           description: "Parent Task UUID"
 *         parentSubtaskId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional parent subtask UUID for multi-level nesting"
 *         title:
 *           type: string
 *           maxLength: 1000
 *           description: "Subtask checklist text or ciphertext"
 *         isCompleted:
 *           type: boolean
 *           description: "Whether the subtask is checked off"
 *         completedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Completion timestamp in epoch ms"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Order within the parent task or subtask"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether title is E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     TaskSubtask:
 *       allOf:
 *         - $ref: '#/components/schemas/TaskSubtaskInput'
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
 *     TaskSubtaskList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/TaskSubtask'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('task-subtasks')
export class TaskSubtasksController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListTaskSubtasksInput, TaskSubtask[], TaskSubtaskList> = {
    name: 'task-subtasks.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'taskSubtask', action: 'read' } },
    pre: preListTaskSubtasks,
    controller: (context) => this.listTaskSubtasks(context),
    post: listTaskSubtasksPost
  }

  private readonly getOperation: OperationDefinition<TaskSubtaskIdInput, TaskSubtask, TaskSubtask> = {
    name: 'task-subtasks.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'taskSubtask', action: 'read' } },
    pre: preTaskSubtaskId,
    controller: (context) => this.getTaskSubtask(context),
    post: getTaskSubtaskPost
  }

  private readonly createOperation: OperationDefinition<TaskSubtaskAttributes, TaskSubtask, TaskSubtask> = {
    name: 'task-subtasks.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'taskSubtask', action: 'create' } },
    pre: preCreateTaskSubtask,
    controller: (context) => this.createTaskSubtask(context),
    post: createTaskSubtaskPost
  }

  private readonly updateOperation: OperationDefinition<UpdateTaskSubtaskInput, TaskSubtask, TaskSubtask> = {
    name: 'task-subtasks.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'taskSubtask', action: 'update' } },
    pre: preUpdateTaskSubtask,
    controller: (context) => this.updateTaskSubtask(context),
    post: updateTaskSubtaskPost
  }

  private readonly deleteOperation: OperationDefinition<TaskSubtaskIdInput, TaskSubtask, null> = {
    name: 'task-subtasks.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'taskSubtask', action: 'delete' } },
    pre: preTaskSubtaskId,
    controller: (context) => this.deleteTaskSubtask(context),
    post: deleteTaskSubtaskPost
  }

  /**
   * @openapi
   * /task-subtasks:
   *   get:
   *     tags: [Task subtasks]
   *     summary: List task subtasks visible to the caller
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
   *         description: A page of task subtasks
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TaskSubtaskList'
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
   * /task-subtasks:
   *   post:
   *     tags: [Task subtasks]
   *     summary: Create a task subtask
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/TaskSubtaskInput'
   *     responses:
   *       201:
   *         description: The created task subtask
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TaskSubtask'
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

  private readonly searchOperation: OperationDefinition<SearchTaskSubtasksInput, TaskSubtasksSearchResult, TaskSubtasksSearchResult> = {
    name: 'task-subtasks.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'taskSubtask', action: 'read' } },
    pre: preSearchTaskSubtasks,
    controller: (context) => this.searchTaskSubtasks(context),
    post: searchTaskSubtasksPost
  }

  /**
   * @openapi
   * /task-subtasks/search:
   *   get:
   *     tags: [Task subtasks]
   *     summary: Search task subtasks with filtered facets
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
   *           enum: [sortOrder, createdAt, updatedAt]
   *           default: sortOrder
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: taskId
   *         schema:
   *           type: string
   *       - in: query
   *         name: parentSubtaskId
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
   *                         $ref: '#/components/schemas/TaskSubtask'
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

  private async searchTaskSubtasks(context: ControllerContext<SearchTaskSubtasksInput>): Promise<ControllerResult<TaskSubtasksSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchTaskSubtasks(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /task-subtasks/{id}:
   *   get:
   *     tags: [Task subtasks]
   *     summary: Fetch one task subtask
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
   *         description: The task subtask
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TaskSubtask'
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
   * /task-subtasks/{id}:
   *   patch:
   *     tags: [Task subtasks]
   *     summary: Update a task subtask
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
   *             $ref: '#/components/schemas/TaskSubtaskChanges'
   *     responses:
   *       200:
   *         description: The updated task subtask
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TaskSubtask'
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
   * /task-subtasks/{id}:
   *   delete:
   *     tags: [Task subtasks]
   *     summary: Delete a task subtask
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
   *         description: The task subtask was deleted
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

  private async listTaskSubtasks(context: ControllerContext<ListTaskSubtasksInput>): Promise<ControllerResult<TaskSubtask[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listTaskSubtasks(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getTaskSubtask(context: ControllerContext<TaskSubtaskIdInput>): Promise<ControllerResult<TaskSubtask>> {
    const existing = await findTaskSubtask(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createTaskSubtask(context: ControllerContext<TaskSubtaskAttributes>): Promise<ControllerResult<TaskSubtask>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const taskSubtask: TaskSubtask = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertTaskSubtask(context.db, taskSubtask)
    return controllerOk(taskSubtask)
  }

  private async updateTaskSubtask(context: ControllerContext<UpdateTaskSubtaskInput>): Promise<ControllerResult<TaskSubtask>> {
    const existing = await findTaskSubtask(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateTaskSubtask(context.db, existing.id, context.input.changes, now)
    return controllerOk({ ...existing, ...withoutUndefined(context.input.changes), updatedAt: now })
  }

  private async deleteTaskSubtask(context: ControllerContext<TaskSubtaskIdInput>): Promise<ControllerResult<TaskSubtask>> {
    const existing = await findTaskSubtask(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteTaskSubtask(context.db, existing.id)
    return controllerOk(existing)
  }
}
