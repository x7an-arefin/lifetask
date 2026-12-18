import { scheduleSuccessor } from '../../core/task-recurrence.js'
import { preSearchTasks } from './tasks.pre.js'
import { searchTasksPost } from './tasks.post.js'
import { searchTasks } from './tasks.repository.js'
import type { SearchTasksInput, TasksSearchResult } from './tasks.schemas.js'
import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Patch, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal } from '../../core/ports/auth.js'
import { newId } from '../../shared/ids.js'
import { withoutUndefined } from '../../shared/objects.js'
import { Clock } from '../../shared/time.js'
import { createTaskPost, deleteTaskPost, getTaskPost, listTasksPost, updateTaskPost } from './tasks.post.js'
import { preCreateTask, preTaskId, preListTasks, preUpdateTask } from './tasks.pre.js'
import { deleteTask, findTask, insertTask, listTasks, updateTask } from './tasks.repository.js'
import type { ListTasksInput, Task, TaskAttributes, TaskIdInput, TaskList, UpdateTaskInput } from './tasks.schemas.js'

function canAccess(principal: Principal | null, task: Task): principal is Principal {
  return principal !== null && (task.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'Task not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     TaskInput:
 *       type: object
 *       required: [areaId, title, status, isImportant, isUrgent, priority, agedFromAt, progressPercent, justCameUp, isPinned, isCompleted, sortOrder, isEncrypted]
 *       properties:
 *         areaId:
 *           type: string
 *           maxLength: 36
 *           description: "Owning Area of Life UUID"
 *         goalId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional Goal UUID"
 *         title:
 *           type: string
 *           maxLength: 1000
 *           description: "Task title in plaintext or E2EE ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 50000
 *           description: "Rich Markdown body or E2EE ciphertext"
 *         extractedLinksJson:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "JSON array of extracted URLs or ciphertext"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "now, later, next, started, waiting, or completed"
 *         motivation:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Must/Should/Want tier: must, should, or want"
 *         eisenhowerQuadrant:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "do_now, delegate, do_later, or avoid"
 *         isImportant:
 *           type: boolean
 *           description: "Preserved importance flag across workflow switches"
 *         isUrgent:
 *           type: boolean
 *           description: "Preserved urgency flag across workflow switches"
 *         plannedDate:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Plan Your Days bucket date in YYYY-MM-DD format"
 *         priority:
 *           type: integer
 *           minimum: -100
 *           maximum: 100
 *           description: "User priority rank used by Age plus Priority sorting"
 *         agedFromAt:
 *           type: integer
 *           minimum: 0
 *           description: "Epoch ms baseline for task age, reset when deferred task surfaces"
 *         estimateMinutes:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 10080
 *           description: "Estimated duration in minutes"
 *         progressPercent:
 *           type: integer
 *           minimum: 0
 *           maximum: 100
 *           description: "Partial completion percentage from 0 to 100"
 *         scheduledDate:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Deferred future reminder date in YYYY-MM-DD format"
 *         surfacedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Epoch ms when deferred task surfaced into just came up triage"
 *         justCameUp:
 *           type: boolean
 *           description: "True when deferred task reached its date and awaits placement"
 *         isPinned:
 *           type: boolean
 *           description: "Pinned tasks stay anchored at the top of active lists"
 *         isCompleted:
 *           type: boolean
 *           description: "Completion flag for logbook filtering"
 *         completedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Completion timestamp in epoch milliseconds"
 *         recurrenceRule:
 *           type: [string, 'null']
 *           maxLength: 200
 *           description: "Optional recurrence rule string"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Origin such as manual, email, zapier, shortcuts, bookmarklet, or api"
 *         sourceId:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "External identifier for deduplicated ingest"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Manual tie-breaker order"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether content fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     TaskChanges:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         areaId:
 *           type: string
 *           maxLength: 36
 *           description: "Owning Area of Life UUID"
 *         goalId:
 *           type: [string, 'null']
 *           maxLength: 36
 *           description: "Optional Goal UUID"
 *         title:
 *           type: string
 *           maxLength: 1000
 *           description: "Task title in plaintext or E2EE ciphertext"
 *         description:
 *           type: [string, 'null']
 *           maxLength: 50000
 *           description: "Rich Markdown body or E2EE ciphertext"
 *         extractedLinksJson:
 *           type: [string, 'null']
 *           maxLength: 10000
 *           description: "JSON array of extracted URLs or ciphertext"
 *         status:
 *           type: string
 *           maxLength: 32
 *           description: "now, later, next, started, waiting, or completed"
 *         motivation:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Must/Should/Want tier: must, should, or want"
 *         eisenhowerQuadrant:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "do_now, delegate, do_later, or avoid"
 *         isImportant:
 *           type: boolean
 *           description: "Preserved importance flag across workflow switches"
 *         isUrgent:
 *           type: boolean
 *           description: "Preserved urgency flag across workflow switches"
 *         plannedDate:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Plan Your Days bucket date in YYYY-MM-DD format"
 *         priority:
 *           type: integer
 *           minimum: -100
 *           maximum: 100
 *           description: "User priority rank used by Age plus Priority sorting"
 *         agedFromAt:
 *           type: integer
 *           minimum: 0
 *           description: "Epoch ms baseline for task age, reset when deferred task surfaces"
 *         estimateMinutes:
 *           type: [integer, 'null']
 *           minimum: 1
 *           maximum: 10080
 *           description: "Estimated duration in minutes"
 *         progressPercent:
 *           type: integer
 *           minimum: 0
 *           maximum: 100
 *           description: "Partial completion percentage from 0 to 100"
 *         scheduledDate:
 *           type: [string, 'null']
 *           maxLength: 32
 *           description: "Deferred future reminder date in YYYY-MM-DD format"
 *         surfacedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Epoch ms when deferred task surfaced into just came up triage"
 *         justCameUp:
 *           type: boolean
 *           description: "True when deferred task reached its date and awaits placement"
 *         isPinned:
 *           type: boolean
 *           description: "Pinned tasks stay anchored at the top of active lists"
 *         isCompleted:
 *           type: boolean
 *           description: "Completion flag for logbook filtering"
 *         completedAt:
 *           type: [integer, 'null']
 *           minimum: 0
 *           description: "Completion timestamp in epoch milliseconds"
 *         recurrenceRule:
 *           type: [string, 'null']
 *           maxLength: 200
 *           description: "Optional recurrence rule string"
 *         source:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Origin such as manual, email, zapier, shortcuts, bookmarklet, or api"
 *         sourceId:
 *           type: [string, 'null']
 *           maxLength: 255
 *           description: "External identifier for deduplicated ingest"
 *         sortOrder:
 *           type: integer
 *           minimum: 0
 *           description: "Manual tie-breaker order"
 *         isEncrypted:
 *           type: boolean
 *           description: "Whether content fields are E2EE ciphertext"
 *         encryptionNonce:
 *           type: [string, 'null']
 *           maxLength: 64
 *           description: "Base64 NaCl nonce when encrypted"
 *     Task:
 *       allOf:
 *         - $ref: '#/components/schemas/TaskInput'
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
 *     TaskList:
 *       type: object
 *       required: [items, limit, offset]
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Task'
 *         limit:
 *           type: integer
 *         offset:
 *           type: integer
 */
@Controller('tasks')
export class TasksController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly listOperation: OperationDefinition<ListTasksInput, Task[], TaskList> = {
    name: 'tasks.list',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'task', action: 'read' } },
    pre: preListTasks,
    controller: (context) => this.listTasks(context),
    post: listTasksPost
  }

  private readonly getOperation: OperationDefinition<TaskIdInput, Task, Task> = {
    name: 'tasks.get',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'task', action: 'read' } },
    pre: preTaskId,
    controller: (context) => this.getTask(context),
    post: getTaskPost
  }

  private readonly createOperation: OperationDefinition<TaskAttributes, Task, Task> = {
    name: 'tasks.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'task', action: 'create' } },
    pre: preCreateTask,
    controller: (context) => this.createTask(context),
    post: createTaskPost
  }

  private readonly updateOperation: OperationDefinition<UpdateTaskInput, Task, Task> = {
    name: 'tasks.update',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'task', action: 'update' } },
    pre: preUpdateTask,
    controller: (context) => this.updateTask(context),
    post: updateTaskPost
  }

  private readonly deleteOperation: OperationDefinition<TaskIdInput, Task, null> = {
    name: 'tasks.delete',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'task', action: 'delete' } },
    pre: preTaskId,
    controller: (context) => this.deleteTask(context),
    post: deleteTaskPost
  }

  /**
   * @openapi
   * /tasks:
   *   get:
   *     tags: [Tasks]
   *     summary: List tasks visible to the caller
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
   *         description: A page of tasks
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/TaskList'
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
   * /tasks:
   *   post:
   *     tags: [Tasks]
   *     summary: Create a task
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/TaskInput'
   *     responses:
   *       201:
   *         description: The created task
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Task'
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

  private readonly searchOperation: OperationDefinition<SearchTasksInput, TasksSearchResult, TasksSearchResult> = {
    name: 'tasks.search',
    mode: 'read',
    security: { auth: 'session', permission: { resource: 'task', action: 'read' } },
    pre: preSearchTasks,
    controller: (context) => this.searchTasks(context),
    post: searchTasksPost
  }

  /**
   * @openapi
   * /tasks/search:
   *   get:
   *     tags: [Tasks]
   *     summary: Search tasks with filtered facets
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
   *           enum: [priority, agedFromAt, estimateMinutes, progressPercent, completedAt, plannedDate, scheduledDate, sortOrder, createdAt, updatedAt]
   *           default: priority
   *       - in: query
   *         name: order
   *         schema:
   *           type: string
   *           enum: [asc, desc]
   *           default: desc
   *       - in: query
   *         name: areaId
   *         schema:
   *           type: string
   *       - in: query
   *         name: goalId
   *         schema:
   *           type: string
   *       - in: query
   *         name: status
   *         schema:
   *           type: string
   *       - in: query
   *         name: motivation
   *         schema:
   *           type: string
   *       - in: query
   *         name: eisenhowerQuadrant
   *         schema:
   *           type: string
   *       - in: query
   *         name: plannedDate
   *         schema:
   *           type: string
   *       - in: query
   *         name: scheduledDate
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
   *                         $ref: '#/components/schemas/Task'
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

  private async searchTasks(context: ControllerContext<SearchTasksInput>): Promise<ControllerResult<TasksSearchResult>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await searchTasks(context.db, ownerId, context.input))
  }

  /**
   * @openapi
   * /tasks/{id}:
   *   get:
   *     tags: [Tasks]
   *     summary: Fetch one task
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
   *         description: The task
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Task'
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
   * /tasks/{id}:
   *   patch:
   *     tags: [Tasks]
   *     summary: Update a task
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
   *             $ref: '#/components/schemas/TaskChanges'
   *     responses:
   *       200:
   *         description: The updated task
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/Task'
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
   * /tasks/{id}:
   *   delete:
   *     tags: [Tasks]
   *     summary: Delete a task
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
   *         description: The task was deleted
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

  private async listTasks(context: ControllerContext<ListTasksInput>): Promise<ControllerResult<Task[]>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const ownerId = principal.roles.includes('admin') ? null : principal.userId
    return controllerOk(await listTasks(context.db, ownerId, context.input.limit, context.input.offset))
  }

  private async getTask(context: ControllerContext<TaskIdInput>): Promise<ControllerResult<Task>> {
    const existing = await findTask(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    return controllerOk(existing)
  }

  private async createTask(context: ControllerContext<TaskAttributes>): Promise<ControllerResult<Task>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const task: Task = { ...context.input, id: newId(), ownerId: principal.userId, createdAt: now, updatedAt: now }
    await insertTask(context.db, task)
    return controllerOk(task)
  }

  private async updateTask(context: ControllerContext<UpdateTaskInput>): Promise<ControllerResult<Task>> {
    const existing = await findTask(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    const now = Math.max(this.clock.now(), existing.updatedAt + 1)
    await updateTask(context.db, existing.id, context.input.changes, now)
    const updated = { ...existing, ...withoutUndefined(context.input.changes), updatedAt: now }
    const resetAnchor = updated.scheduledDate !== existing.scheduledDate || updated.recurrenceRule !== existing.recurrenceRule
    if (resetAnchor) await context.db.query('UPDATE tasks SET recurrence_day = NULL WHERE id = ?', [existing.id])
    if (!existing.isCompleted && updated.isCompleted) {
      await scheduleSuccessor(context.db, existing.ownerId, existing.id, now, updated, resetAnchor)
    }
    return controllerOk(updated)
  }

  private async deleteTask(context: ControllerContext<TaskIdInput>): Promise<ControllerResult<Task>> {
    const existing = await findTask(context.db, context.input.id)
    if (existing === null || !canAccess(context.principal, existing)) return notFound()
    await deleteTask(context.db, existing.id)
    return controllerOk(existing)
  }
}
