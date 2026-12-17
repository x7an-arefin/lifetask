import type { Context } from 'hono'
import { Controller, Ctx, Get, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { SqlExecutor, SqlValue } from '../../core/ports/database.js'
import { newId } from '../../shared/ids.js'
import { activeSectionsForWorkflow, computeTaskUrgencyScore, defaultSectionForWorkflow, toIsoDate, type WorkflowType } from '../../shared/lifetask.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import { Clock } from '../../shared/time.js'
import { jsonPost } from './task-workflows.post.js'
import {
  preCompleteTask,
  preDeferTask,
  preDeleteGoal,
  preLogbook,
  preNextOverview,
  prePrioritized,
  preStartFocus,
  preSurfaceDue,
  preSwitchWorkflow,
  preUuidParam
} from './task-workflows.pre.js'
import type {
  CompleteTaskInput,
  CompleteTaskOutput,
  DeferTaskInput,
  DeferTaskOutput,
  DeleteGoalInput,
  DeleteGoalOutput,
  DuplicateTaskOutput,
  FocusSessionOutput,
  GoalProgressOutput,
  LogbookEntry,
  LogbookOutput,
  LogbookQuery,
  NextOverviewArea,
  NextOverviewOutput,
  NextOverviewQuery,
  PrioritizedOutput,
  PrioritizedQuery,
  RankedTask,
  StartFocusInput,
  SurfaceDueInput,
  SurfaceDueOutput,
  SwitchWorkflowInput,
  SwitchWorkflowOutput,
  UuidParam
} from './task-workflows.schemas.js'

type Row = Record<string, unknown>

const taskSelect = 'id, area_id, goal_id, title, status, motivation, eisenhower_quadrant, planned_date, priority, aged_from_at, estimate_minutes, progress_percent, scheduled_date, just_came_up, is_pinned, is_completed, completed_at, is_encrypted, sort_order, created_at'

function toRankedTask(row: Row, nowMs: number): RankedTask & { sortOrder: number; createdAt: number } {
  const priority = readNumber(row.priority)
  const agedFromAt = readNumber(row.aged_from_at)
  const isPinned = readFlag(row.is_pinned)
  return {
    id: readText(row.id),
    areaId: readText(row.area_id),
    goalId: readNullableText(row.goal_id),
    title: readText(row.title),
    status: readText(row.status),
    motivation: readNullableText(row.motivation),
    eisenhowerQuadrant: readNullableText(row.eisenhower_quadrant),
    plannedDate: readNullableText(row.planned_date),
    priority,
    agedFromAt,
    urgencyScore: computeTaskUrgencyScore(priority, agedFromAt, isPinned, nowMs),
    estimateMinutes: readNullableNumber(row.estimate_minutes),
    progressPercent: readNumber(row.progress_percent),
    scheduledDate: readNullableText(row.scheduled_date),
    justCameUp: readFlag(row.just_came_up),
    isPinned,
    isCompleted: readFlag(row.is_completed),
    completedAt: readNullableNumber(row.completed_at),
    isEncrypted: readFlag(row.is_encrypted),
    sortOrder: readNumber(row.sort_order),
    createdAt: readNumber(row.created_at)
  }
}

function stripSortMeta(task: RankedTask & { sortOrder: number; createdAt: number }): RankedTask {
  const { sortOrder: _s, createdAt: _c, ...rest } = task
  return rest
}

function sortByUrgency(tasks: Array<RankedTask & { sortOrder: number; createdAt: number }>): RankedTask[] {
  return [...tasks]
    .sort((a, b) => b.urgencyScore - a.urgencyScore || a.sortOrder - b.sortOrder || a.createdAt - b.createdAt || a.id.localeCompare(b.id))
    .map(stripSortMeta)
}

async function resolveWipLimit(db: SqlExecutor, ownerId: string, areaId: string | undefined): Promise<{ limit: number; workflow: WorkflowType | null }> {
  let areaLimit: number | null = null
  let workflow: WorkflowType | null = null
  if (areaId !== undefined) {
    const areaRes = await db.query<Row>('SELECT wip_limit, workflow FROM areas WHERE id = ? AND owner_id = ?', [areaId, ownerId])
    const area = areaRes.rows[0]
    if (area) {
      areaLimit = readNullableNumber(area.wip_limit)
      const wf = readText(area.workflow) as WorkflowType
      if (wf in activeSectionsForWorkflow) workflow = wf
    }
  }
  if (areaLimit !== null) return { limit: areaLimit, workflow }
  const prefRes = await db.query<Row>('SELECT wip_limit FROM user_preferences WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 1', [ownerId])
  const pref = prefRes.rows[0]
  return { limit: pref ? readNumber(pref.wip_limit) : 0, workflow }
}

@Controller('task-workflows')
export class TaskWorkflowsController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly prioritizedOp: OperationDefinition<PrioritizedQuery, PrioritizedOutput, PrioritizedOutput> = {
    name: 'task-workflows.prioritized',
    mode: 'read',
    security: { auth: 'session' },
    pre: prePrioritized,
    controller: (context) => this.getPrioritized(context),
    post: jsonPost(200)
  }

  private readonly nextOp: OperationDefinition<NextOverviewQuery, NextOverviewOutput, NextOverviewOutput> = {
    name: 'task-workflows.next',
    mode: 'read',
    security: { auth: 'session' },
    pre: preNextOverview,
    controller: (context) => this.getNextOverview(context),
    post: jsonPost(200)
  }

  private readonly logbookOp: OperationDefinition<LogbookQuery, LogbookOutput, LogbookOutput> = {
    name: 'task-workflows.logbook',
    mode: 'read',
    security: { auth: 'session' },
    pre: preLogbook,
    controller: (context) => this.getLogbook(context),
    post: jsonPost(200)
  }

  private readonly goalProgressOp: OperationDefinition<UuidParam, GoalProgressOutput, GoalProgressOutput> = {
    name: 'task-workflows.goal-progress',
    mode: 'read',
    security: { auth: 'session' },
    pre: preUuidParam,
    controller: (context) => this.getGoalProgress(context),
    post: jsonPost(200)
  }

  private readonly completeTaskOp: OperationDefinition<CompleteTaskInput, CompleteTaskOutput, CompleteTaskOutput> = {
    name: 'task-workflows.complete-task',
    mode: 'write',
    security: { auth: 'session' },
    pre: preCompleteTask,
    controller: (context) => this.completeTask(context),
    post: jsonPost(200)
  }

  private readonly deferTaskOp: OperationDefinition<DeferTaskInput, DeferTaskOutput, DeferTaskOutput> = {
    name: 'task-workflows.defer-task',
    mode: 'write',
    security: { auth: 'session' },
    pre: preDeferTask,
    controller: (context) => this.deferTask(context),
    post: jsonPost(200)
  }

  private readonly duplicateTaskOp: OperationDefinition<UuidParam, DuplicateTaskOutput, DuplicateTaskOutput> = {
    name: 'task-workflows.duplicate-task',
    mode: 'write',
    security: { auth: 'session' },
    pre: preUuidParam,
    controller: (context) => this.duplicateTask(context),
    post: jsonPost(201)
  }

  private readonly surfaceDueOp: OperationDefinition<SurfaceDueInput, SurfaceDueOutput, SurfaceDueOutput> = {
    name: 'task-workflows.surface-due',
    mode: 'write',
    security: { auth: 'session' },
    pre: preSurfaceDue,
    controller: (context) => this.surfaceDue(context),
    post: jsonPost(200)
  }

  private readonly switchWorkflowOp: OperationDefinition<SwitchWorkflowInput, SwitchWorkflowOutput, SwitchWorkflowOutput> = {
    name: 'task-workflows.switch-workflow',
    mode: 'write',
    security: { auth: 'session' },
    pre: preSwitchWorkflow,
    controller: (context) => this.switchWorkflow(context),
    post: jsonPost(200)
  }

  private readonly deleteGoalOp: OperationDefinition<DeleteGoalInput, DeleteGoalOutput, DeleteGoalOutput> = {
    name: 'task-workflows.delete-goal',
    mode: 'write',
    security: { auth: 'session' },
    pre: preDeleteGoal,
    controller: (context) => this.deleteGoal(context),
    post: jsonPost(200)
  }

  private readonly startFocusOp: OperationDefinition<StartFocusInput, FocusSessionOutput, FocusSessionOutput> = {
    name: 'task-workflows.start-focus',
    mode: 'write',
    security: { auth: 'session' },
    pre: preStartFocus,
    controller: (context) => this.startFocus(context),
    post: jsonPost(201)
  }

  private readonly cancelFocusOp: OperationDefinition<UuidParam, FocusSessionOutput, FocusSessionOutput> = {
    name: 'task-workflows.cancel-focus',
    mode: 'write',
    security: { auth: 'session' },
    pre: preUuidParam,
    controller: (context) => this.finishFocus(context, 'cancelled'),
    post: jsonPost(200)
  }

  private readonly completeFocusOp: OperationDefinition<UuidParam, FocusSessionOutput, FocusSessionOutput> = {
    name: 'task-workflows.complete-focus',
    mode: 'write',
    security: { auth: 'session' },
    pre: preUuidParam,
    controller: (context) => this.finishFocus(context, 'completed'),
    post: jsonPost(200)
  }

  /**
   * @openapi
   * /task-workflows/prioritized:
   *   get:
   *     tags: [Task Workflows]
   *     summary: List tasks ranked by the Age plus Priority engine with WIP warning status
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: areaId
   *         schema:
   *           type: string
   *           format: uuid
   *       - in: query
   *         name: goalId
   *         schema:
   *           type: string
   *           format: uuid
   *       - in: query
   *         name: status
   *         schema:
   *           type: string
   *       - in: query
   *         name: includeCompleted
   *         schema:
   *           type: string
   *           enum: [true, false]
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 200
   *           default: 100
   *     responses:
   *       200:
   *         description: Ranked tasks and WIP guardrail metrics
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('prioritized')
  prioritized(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.prioritizedOp, 'none')
  }

  /**
   * @openapi
   * /task-workflows/next:
   *   get:
   *     tags: [Task Workflows]
   *     summary: Cross-area Next to work on overview capping flat Priority Lists
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: today
   *         schema:
   *           type: string
   *       - in: query
   *         name: limitPerArea
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 50
   *           default: 10
   *     responses:
   *       200:
   *         description: Just came up tasks and top actionable items per area
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('next')
  next(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.nextOp, 'none')
  }

  /**
   * @openapi
   * /task-workflows/logbook:
   *   get:
   *     tags: [Task Workflows]
   *     summary: List completed tasks archive with total completion counter
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: query
   *         name: areaId
   *         schema:
   *           type: string
   *           format: uuid
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 100
   *           default: 50
   *       - in: query
   *         name: offset
   *         schema:
   *           type: integer
   *           minimum: 0
   *           default: 0
   *     responses:
   *       200:
   *         description: Logbook page and total completed count
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Get('logbook')
  logbook(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.logbookOp, 'none')
  }

  /**
   * @openapi
   * /task-workflows/goals/{id}/progress:
   *   get:
   *     tags: [Task Workflows]
   *     summary: Compute task completion progress for a goal
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       200:
   *         description: Goal progress counts and percentage
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Get('goals/:id/progress')
  goalProgress(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.goalProgressOp, 'none')
  }

  /**
   * @openapi
   * /task-workflows/tasks/{id}/complete:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Mark a task completed or reopen it and sync active focus timers and time blocks
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               completed:
   *                 type: boolean
   *                 default: true
   *     responses:
   *       200:
   *         description: Updated task completion state
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('tasks/:id/complete')
  complete(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.completeTaskOp, 'json')
  }

  /**
   * @openapi
   * /task-workflows/tasks/{id}/defer:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Defer a task to Later until a scheduled future date
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [scheduledDate]
   *             properties:
   *               scheduledDate:
   *                 type: string
   *     responses:
   *       200:
   *         description: Deferred task metadata
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('tasks/:id/defer')
  defer(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.deferTaskOp, 'json')
  }

  /**
   * @openapi
   * /task-workflows/tasks/{id}/duplicate:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Duplicate a task and all nested subtasks atomically
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       201:
   *         description: Cloned task identifier and subtask count
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('tasks/:id/duplicate')
  duplicate(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.duplicateTaskOp, 'none')
  }

  /**
   * @openapi
   * /task-workflows/surface-due:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Surface deferred tasks whose scheduled date has arrived and reset their age
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               today:
   *                 type: string
   *     responses:
   *       200:
   *         description: Surfaced task ids and count
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   */
  @Post('surface-due')
  surface(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.surfaceDueOp, 'json')
  }

  /**
   * @openapi
   * /task-workflows/areas/{id}/switch-workflow:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Non-destructively switch an area between all six prioritization workflows
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [workflow]
   *             properties:
   *               workflow:
   *                 type: string
   *                 enum: [now_later, kanban, priority_list, plan_your_days, must_should_want, eisenhower_matrix]
   *               defaultSection:
   *                 type: string
   *     responses:
   *       200:
   *         description: Updated area workflow settings
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('areas/:id/switch-workflow')
  switchAreaWorkflow(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.switchWorkflowOp, 'json')
  }

  /**
   * @openapi
   * /task-workflows/goals/{id}/delete:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Safely delete a goal by either unsetting the goal on remaining tasks or deleting them
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [taskAction]
   *             properties:
   *               taskAction:
   *                 type: string
   *                 enum: [unset, delete]
   *     responses:
   *       200:
   *         description: Deletion outcome and affected task count
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('goals/:id/delete')
  removeGoal(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.deleteGoalOp, 'json')
  }

  /**
   * @openapi
   * /task-workflows/focus/start:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Start a cloud-synced focus timer and cancel any previously running timer
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [taskId]
   *             properties:
   *               taskId:
   *                 type: string
   *                 format: uuid
   *               durationMinutes:
   *                 type: integer
   *                 minimum: 1
   *                 maximum: 240
   *               deviceLabel:
   *                 type: string
   *     responses:
   *       201:
   *         description: Active focus session state
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('focus/start')
  startFocusSession(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.startFocusOp, 'json')
  }

  /**
   * @openapi
   * /task-workflows/focus/{id}/cancel:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Cancel a running or paused focus timer
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       200:
   *         description: Cancelled focus session state
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('focus/:id/cancel')
  cancelFocusSession(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.cancelFocusOp, 'none')
  }

  /**
   * @openapi
   * /task-workflows/focus/{id}/complete:
   *   post:
   *     tags: [Task Workflows]
   *     summary: Mark a focus timer completed
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       200:
   *         description: Completed focus session state
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('focus/:id/complete')
  completeFocusSession(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.completeFocusOp, 'none')
  }

  private async getPrioritized(context: ControllerContext<PrioritizedQuery>): Promise<ControllerResult<PrioritizedOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const conditions = ['owner_id = ?']
    const params: SqlValue[] = [ownerId]
    if (context.input.areaId !== undefined) {
      conditions.push('area_id = ?')
      params.push(context.input.areaId)
    }
    if (context.input.goalId !== undefined) {
      conditions.push('goal_id = ?')
      params.push(context.input.goalId)
    }
    if (context.input.status !== undefined) {
      conditions.push('status = ?')
      params.push(context.input.status)
    }
    if (!context.input.includeCompleted) {
      conditions.push('is_completed = ?')
      params.push(false)
    }
    const rows = await context.db.query<Row>(`SELECT ${taskSelect} FROM tasks WHERE ${conditions.join(' AND ')}`, params)
    const ranked = sortByUrgency(rows.rows.map((row) => toRankedTask(row, now)))
    const { limit: wipLimit, workflow } = await resolveWipLimit(context.db, ownerId, context.input.areaId)
    const activeStatuses = workflow !== null ? activeSectionsForWorkflow[workflow] : ['now', 'started']
    const activeCount = ranked.filter((task) => !task.isCompleted && activeStatuses.includes(task.status)).length
    const justCameUpCount = ranked.filter((task) => !task.isCompleted && task.justCameUp).length
    const recommended = ranked.find((task) => !task.isCompleted)
    return controllerOk({
      items: ranked.slice(0, context.input.limit),
      recommendedNextTaskId: recommended?.id ?? null,
      activeCount,
      wipLimit,
      wipWarning: wipLimit > 0 && activeStatuses.length > 0 && activeCount > wipLimit,
      justCameUpCount
    })
  }

  private async getNextOverview(context: ControllerContext<NextOverviewQuery>): Promise<ControllerResult<NextOverviewOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const today = context.input.today ?? toIsoDate(now)
    const areaRows = await context.db.query<Row>('SELECT id, name, workflow, color FROM areas WHERE owner_id = ? AND is_archived = ? ORDER BY sort_order ASC, created_at ASC', [ownerId, false])
    const taskRows = await context.db.query<Row>(`SELECT ${taskSelect} FROM tasks WHERE owner_id = ? AND is_completed = ?`, [ownerId, false])
    const allTasks = sortByUrgency(taskRows.rows.map((row) => toRankedTask(row, now)))
    const justCameUp = allTasks.filter((task) => task.justCameUp || (task.scheduledDate !== null && task.scheduledDate <= today && task.status === 'later'))
    const areas: NextOverviewArea[] = []
    for (const area of areaRows.rows) {
      const areaId = readText(area.id)
      const workflow = readText(area.workflow) as WorkflowType
      const matching = allTasks.filter((task) => {
        if (task.areaId !== areaId) return false
        if (workflow === 'priority_list') return task.scheduledDate === null || task.scheduledDate <= today
        if (workflow === 'kanban') return task.status === 'started' || task.status === 'next'
        if (workflow === 'plan_your_days') return task.status === 'now' || (task.plannedDate !== null && task.plannedDate <= today)
        return task.status === 'now' || task.status === 'started'
      })
      const cap = workflow === 'priority_list' ? Math.min(10, context.input.limitPerArea) : context.input.limitPerArea
      if (matching.length > 0) {
        areas.push({
          areaId,
          areaName: readText(area.name),
          workflow,
          color: readText(area.color),
          tasks: matching.slice(0, cap)
        })
      }
    }
    return controllerOk({ today, justCameUp, areas })
  }

  private async getLogbook(context: ControllerContext<LogbookQuery>): Promise<ControllerResult<LogbookOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const conditions = ['t.owner_id = ?', 't.is_completed = ?']
    const params: SqlValue[] = [ownerId, true]
    if (context.input.areaId !== undefined) {
      conditions.push('t.area_id = ?')
      params.push(context.input.areaId)
    }
    const where = conditions.join(' AND ')
    const countRes = await context.db.query<Row>(`SELECT COUNT(*) AS count FROM tasks t WHERE ${where}`, params)
    const rows = await context.db.query<Row>(
      `SELECT t.id, t.area_id, t.goal_id, t.title, t.completed_at, t.estimate_minutes, t.is_encrypted, a.name AS area_name, a.color AS area_color FROM tasks t LEFT JOIN areas a ON a.id = t.area_id AND a.owner_id = t.owner_id WHERE ${where} ORDER BY t.completed_at DESC, t.updated_at DESC LIMIT ? OFFSET ?`,
      [...params, context.input.limit, context.input.offset]
    )
    const items: LogbookEntry[] = rows.rows.map((row) => ({
      id: readText(row.id),
      areaId: readText(row.area_id),
      areaName: readNullableText(row.area_name),
      areaColor: readNullableText(row.area_color),
      goalId: readNullableText(row.goal_id),
      title: readText(row.title),
      completedAt: readNullableNumber(row.completed_at),
      estimateMinutes: readNullableNumber(row.estimate_minutes),
      isEncrypted: readFlag(row.is_encrypted)
    }))
    return controllerOk({
      totalCompleted: readNumber(countRes.rows[0]?.count ?? 0),
      items,
      limit: context.input.limit,
      offset: context.input.offset
    })
  }

  private async getGoalProgress(context: ControllerContext<UuidParam>): Promise<ControllerResult<GoalProgressOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const goalRes = await context.db.query<Row>('SELECT id, status FROM goals WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    const goal = goalRes.rows[0]
    if (!goal) return controllerFail('NOT_FOUND', 'Goal not found', 404)
    const taskRes = await context.db.query<Row>('SELECT is_completed FROM tasks WHERE goal_id = ? AND owner_id = ?', [context.input.id, ownerId])
    const totalTasks = taskRes.rows.length
    const completedTasks = taskRes.rows.filter((row) => readFlag(row.is_completed)).length
    const remainingTasks = totalTasks - completedTasks
    const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100)
    return controllerOk({
      goalId: readText(goal.id),
      status: readText(goal.status),
      totalTasks,
      completedTasks,
      remainingTasks,
      progressPercent
    })
  }

  private async completeTask(context: ControllerContext<CompleteTaskInput>): Promise<ControllerResult<CompleteTaskOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const existingRes = await context.db.query<Row>('SELECT id, status FROM tasks WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    if (!existingRes.rows[0]) return controllerFail('NOT_FOUND', 'Task not found', 404)
    const now = this.clock.now()
    const completed = context.input.completed
    const nextStatus = completed ? 'completed' : 'now'
    const completedAt = completed ? now : null
    const progressPercent = completed ? 100 : 0
    await context.db.query(
      'UPDATE tasks SET status = ?, is_completed = ?, completed_at = ?, progress_percent = ?, just_came_up = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
      [nextStatus, completed, completedAt, progressPercent, false, now, context.input.id, ownerId]
    )
    let completedFocusSessions = 0
    let completedTimeBlocks = 0
    if (completed) {
      const running = await context.db.query<Row>('SELECT id FROM focus_sessions WHERE task_id = ? AND owner_id = ? AND status = ?', [context.input.id, ownerId, 'running'])
      if (running.rows.length > 0) {
        await context.db.query('UPDATE focus_sessions SET status = ?, ended_at = ?, updated_at = ? WHERE task_id = ? AND owner_id = ? AND status = ?', ['completed', now, now, context.input.id, ownerId, 'running'])
        completedFocusSessions = running.rows.length
      }
      const today = toIsoDate(now)
      const blocks = await context.db.query<Row>('SELECT id FROM time_blocks WHERE item_type = ? AND item_id = ? AND owner_id = ? AND block_date = ? AND status = ?', ['task', context.input.id, ownerId, today, 'scheduled'])
      if (blocks.rows.length > 0) {
        await context.db.query('UPDATE time_blocks SET status = ?, updated_at = ? WHERE item_type = ? AND item_id = ? AND owner_id = ? AND block_date = ? AND status = ?', ['completed', now, 'task', context.input.id, ownerId, today, 'scheduled'])
        completedTimeBlocks = blocks.rows.length
      }
    }
    return controllerOk({
      taskId: context.input.id,
      status: nextStatus,
      isCompleted: completed,
      completedAt,
      progressPercent,
      completedFocusSessions,
      completedTimeBlocks
    })
  }

  private async deferTask(context: ControllerContext<DeferTaskInput>): Promise<ControllerResult<DeferTaskOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const existing = await context.db.query<Row>('SELECT id FROM tasks WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    if (!existing.rows[0]) return controllerFail('NOT_FOUND', 'Task not found', 404)
    const now = this.clock.now()
    await context.db.query(
      'UPDATE tasks SET status = ?, scheduled_date = ?, just_came_up = ?, surfaced_at = NULL, updated_at = ? WHERE id = ? AND owner_id = ?',
      ['later', context.input.scheduledDate, false, now, context.input.id, ownerId]
    )
    return controllerOk({ taskId: context.input.id, status: 'later', scheduledDate: context.input.scheduledDate, justCameUp: false })
  }

  private async duplicateTask(context: ControllerContext<UuidParam>): Promise<ControllerResult<DuplicateTaskOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const existingRes = await context.db.query<Row>(
      'SELECT area_id, goal_id, title, description, extracted_links_json, status, motivation, eisenhower_quadrant, is_important, is_urgent, planned_date, priority, estimate_minutes, recurrence_rule, sort_order, is_encrypted, encryption_nonce FROM tasks WHERE id = ? AND owner_id = ?',
      [context.input.id, ownerId]
    )
    const src = existingRes.rows[0]
    if (!src) return controllerFail('NOT_FOUND', 'Task not found', 404)
    const now = this.clock.now()
    const clonedId = newId()
    const clonedStatus = readText(src.status) === 'completed' ? 'later' : readText(src.status)
    await context.db.query(
      'INSERT INTO tasks (id, owner_id, area_id, goal_id, title, description, extracted_links_json, status, motivation, eisenhower_quadrant, is_important, is_urgent, planned_date, priority, aged_from_at, estimate_minutes, progress_percent, scheduled_date, surfaced_at, just_came_up, is_pinned, is_completed, completed_at, recurrence_rule, source, source_id, sort_order, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        clonedId,
        ownerId,
        readText(src.area_id),
        readNullableText(src.goal_id),
        readText(src.title),
        readNullableText(src.description),
        readNullableText(src.extracted_links_json),
        clonedStatus,
        readNullableText(src.motivation),
        readNullableText(src.eisenhower_quadrant),
        readFlag(src.is_important),
        readFlag(src.is_urgent),
        readNullableText(src.planned_date),
        readNumber(src.priority),
        now,
        readNullableNumber(src.estimate_minutes),
        0,
        null,
        null,
        false,
        false,
        false,
        null,
        readNullableText(src.recurrence_rule),
        'duplicate',
        null,
        readNumber(src.sort_order) + 1,
        readFlag(src.is_encrypted),
        readNullableText(src.encryption_nonce),
        now,
        now
      ]
    )
    const subtasksRes = await context.db.query<Row>(
      'SELECT id, parent_subtask_id, title, sort_order, is_encrypted, encryption_nonce FROM task_subtasks WHERE task_id = ? AND owner_id = ? ORDER BY sort_order ASC, created_at ASC',
      [context.input.id, ownerId]
    )
    const idMap = new Map<string, string>()
    for (const sub of subtasksRes.rows) idMap.set(readText(sub.id), newId())
    for (const sub of subtasksRes.rows) {
      const oldParent = readNullableText(sub.parent_subtask_id)
      const newParent = oldParent === null ? null : (idMap.get(oldParent) ?? null)
      await context.db.query(
        'INSERT INTO task_subtasks (id, owner_id, task_id, parent_subtask_id, title, is_completed, completed_at, sort_order, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          idMap.get(readText(sub.id)) as string,
          ownerId,
          clonedId,
          newParent,
          readText(sub.title),
          false,
          null,
          readNumber(sub.sort_order),
          readFlag(sub.is_encrypted),
          readNullableText(sub.encryption_nonce),
          now,
          now
        ]
      )
    }
    return controllerOk({ taskId: clonedId, sourceTaskId: context.input.id, duplicatedSubtasks: subtasksRes.rows.length })
  }

  private async surfaceDue(context: ControllerContext<SurfaceDueInput>): Promise<ControllerResult<SurfaceDueOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const today = context.input.today ?? toIsoDate(now)
    const dueRes = await context.db.query<Row>(
      'SELECT id FROM tasks WHERE owner_id = ? AND is_completed = ? AND just_came_up = ? AND scheduled_date IS NOT NULL AND scheduled_date <= ?',
      [ownerId, false, false, today]
    )
    const taskIds = dueRes.rows.map((row) => readText(row.id))
    for (const id of taskIds) {
      await context.db.query(
        'UPDATE tasks SET just_came_up = ?, surfaced_at = ?, aged_from_at = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
        [true, now, now, now, id, ownerId]
      )
    }
    return controllerOk({ today, surfacedCount: taskIds.length, taskIds })
  }

  private async switchWorkflow(context: ControllerContext<SwitchWorkflowInput>): Promise<ControllerResult<SwitchWorkflowOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const existing = await context.db.query<Row>('SELECT id FROM areas WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    if (!existing.rows[0]) return controllerFail('NOT_FOUND', 'Area not found', 404)
    const defaultSection = context.input.defaultSection ?? defaultSectionForWorkflow[context.input.workflow]
    const now = this.clock.now()
    await context.db.query('UPDATE areas SET workflow = ?, default_section = ?, updated_at = ? WHERE id = ? AND owner_id = ?', [context.input.workflow, defaultSection, now, context.input.id, ownerId])
    const countRes = await context.db.query<Row>('SELECT COUNT(*) AS count FROM tasks WHERE area_id = ? AND owner_id = ?', [context.input.id, ownerId])
    return controllerOk({
      areaId: context.input.id,
      workflow: context.input.workflow,
      defaultSection,
      preservedTaskCount: readNumber(countRes.rows[0]?.count ?? 0)
    })
  }

  private async deleteGoal(context: ControllerContext<DeleteGoalInput>): Promise<ControllerResult<DeleteGoalOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const existing = await context.db.query<Row>('SELECT id FROM goals WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    if (!existing.rows[0]) return controllerFail('NOT_FOUND', 'Goal not found', 404)
    const now = this.clock.now()
    const tasksRes = await context.db.query<Row>('SELECT id FROM tasks WHERE goal_id = ? AND owner_id = ?', [context.input.id, ownerId])
    const taskIds = tasksRes.rows.map((row) => readText(row.id))
    if (context.input.taskAction === 'delete') {
      for (const taskId of taskIds) {
        await context.db.query('DELETE FROM task_subtasks WHERE task_id = ? AND owner_id = ?', [taskId, ownerId])
      }
      await context.db.query('DELETE FROM tasks WHERE goal_id = ? AND owner_id = ?', [context.input.id, ownerId])
    } else {
      await context.db.query('UPDATE tasks SET goal_id = NULL, updated_at = ? WHERE goal_id = ? AND owner_id = ?', [now, context.input.id, ownerId])
    }
    await context.db.query('DELETE FROM goals WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    return controllerOk({ goalId: context.input.id, taskAction: context.input.taskAction, affectedTasks: taskIds.length })
  }

  private async startFocus(context: ControllerContext<StartFocusInput>): Promise<ControllerResult<FocusSessionOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const taskRes = await context.db.query<Row>('SELECT id, area_id, status, is_completed FROM tasks WHERE id = ? AND owner_id = ?', [context.input.taskId, ownerId])
    const task = taskRes.rows[0]
    if (!task) return controllerFail('NOT_FOUND', 'Task not found', 404)
    if (readFlag(task.is_completed)) return controllerFail('CONFLICT', 'Cannot start a focus timer on a completed task', 409)
    const prefRes = await context.db.query<Row>('SELECT default_focus_minutes, timer_bell_enabled FROM user_preferences WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 1', [ownerId])
    const pref = prefRes.rows[0]
    const durationMinutes = context.input.durationMinutes ?? (pref ? readNumber(pref.default_focus_minutes) : 25)
    const bellEnabled = pref ? readFlag(pref.timer_bell_enabled) : true
    const now = this.clock.now()
    const endsAt = now + durationMinutes * 60_000
    await context.db.query('UPDATE focus_sessions SET status = ?, ended_at = ?, updated_at = ? WHERE owner_id = ? AND status = ?', ['cancelled', now, now, ownerId, 'running'])
    const areaId = readText(task.area_id)
    const sessionId = newId()
    await context.db.query(
      'INSERT INTO focus_sessions (id, owner_id, task_id, area_id, duration_minutes, status, started_at, ends_at, paused_remaining_ms, ended_at, device_label, bell_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [sessionId, ownerId, context.input.taskId, areaId, durationMinutes, 'running', now, endsAt, null, null, context.input.deviceLabel ?? null, bellEnabled, now, now]
    )
    const currentStatus = readText(task.status)
    let taskMovedToStarted = false
    if (currentStatus === 'now' || currentStatus === 'next' || currentStatus === 'later') {
      await context.db.query('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ? AND owner_id = ?', ['started', now, context.input.taskId, ownerId])
      taskMovedToStarted = true
    }
    return controllerOk({
      id: sessionId,
      taskId: context.input.taskId,
      areaId,
      durationMinutes,
      status: 'running',
      startedAt: now,
      endsAt,
      endedAt: null,
      bellEnabled,
      taskMovedToStarted
    })
  }

  private async finishFocus(context: ControllerContext<UuidParam>, nextStatus: 'cancelled' | 'completed'): Promise<ControllerResult<FocusSessionOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const res = await context.db.query<Row>('SELECT id, task_id, area_id, duration_minutes, status, started_at, ends_at, bell_enabled FROM focus_sessions WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    const row = res.rows[0]
    if (!row) return controllerFail('NOT_FOUND', 'Focus session not found', 404)
    const now = this.clock.now()
    await context.db.query('UPDATE focus_sessions SET status = ?, ended_at = ?, updated_at = ? WHERE id = ? AND owner_id = ?', [nextStatus, now, now, context.input.id, ownerId])
    return controllerOk({
      id: readText(row.id),
      taskId: readText(row.task_id),
      areaId: readText(row.area_id),
      durationMinutes: readNumber(row.duration_minutes),
      status: nextStatus,
      startedAt: readNumber(row.started_at),
      endsAt: readNumber(row.ends_at),
      endedAt: now,
      bellEnabled: readFlag(row.bell_enabled),
      taskMovedToStarted: false
    })
  }
}
