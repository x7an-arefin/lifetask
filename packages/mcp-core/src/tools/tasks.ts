import { z } from 'zod'
import { defineTool, type LifetaskToolDefinition } from '../types.js'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const getPrioritizedTasksTool = defineTool({
  name: 'get_prioritized_tasks',
  title: 'Get prioritized tasks',
  description:
    'Rank tasks using LifeTask Age + Priority + Pin urgency scoring, returning recommendedNextTaskId, activeCount, wipLimit, wipWarning, and justCameUpCount (GET /task-workflows/prioritized).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    areaId: z.uuid().optional().describe('Filter by Area UUID.'),
    goalId: z.uuid().optional().describe('Filter by Goal UUID.'),
    status: z.string().min(1).max(32).optional().describe('Filter by workflow bucket (e.g., "now", "later", "started", "waiting").'),
    includeCompleted: z.boolean().optional().describe('Set true to include completed tasks.'),
    limit: z.number().int().min(1).max(200).default(50).describe('Maximum ranked tasks returned.')
  }),
  execute: (client, input, signal) =>
    client.get(
      '/task-workflows/prioritized',
      {
        ...(input.areaId !== undefined ? { areaId: input.areaId } : {}),
        ...(input.goalId !== undefined ? { goalId: input.goalId } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.includeCompleted !== undefined ? { includeCompleted: input.includeCompleted ? 'true' : 'false' } : {}),
        limit: input.limit
      },
      signal
    )
})

export const getNextTasksOverviewTool = defineTool({
  name: 'get_next_tasks_overview',
  title: 'Get Next To Work On overview',
  description:
    'Cross-area "Next to work on" view surfacing just-came-up reminders and top actionable tasks per Area (capping flat Priority Lists at 10) (GET /task-workflows/next).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    today: isoDate.optional().describe('Optional YYYY-MM-DD date override.'),
    limitPerArea: z.number().int().min(1).max(50).default(10).describe('Max tasks per area.')
  }),
  execute: (client, input, signal) => client.get('/task-workflows/next', input, signal)
})

export const getLogbookTool = defineTool({
  name: 'get_logbook',
  title: 'Get completed Logbook',
  description: 'Fetch completed tasks in the Logbook archive with totalCompleted counter and optional Area filter (GET /task-workflows/logbook).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    areaId: z.uuid().optional().describe('Filter completed tasks by Area UUID.'),
    limit: z.number().int().min(1).max(100).default(30),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/task-workflows/logbook', input, signal)
})

export const searchTasksTool = defineTool({
  name: 'search_tasks',
  title: 'Search tasks',
  description: 'Search and filter tasks across status, motivation, Eisenhower quadrant, planned/scheduled dates, area, and goal (GET /tasks/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    q: z.string().trim().max(200).default('').describe('Substring search across title, description, and sourceId.'),
    areaId: z.string().min(1).max(36).optional(),
    goalId: z.string().min(1).max(36).optional(),
    status: z.string().min(1).max(32).optional(),
    motivation: z.enum(['must', 'should', 'want']).optional(),
    eisenhowerQuadrant: z.enum(['do_now', 'delegate', 'do_later', 'avoid']).optional(),
    plannedDate: isoDate.optional(),
    scheduledDate: isoDate.optional(),
    sort: z
      .enum(['priority', 'agedFromAt', 'estimateMinutes', 'progressPercent', 'completedAt', 'plannedDate', 'scheduledDate', 'sortOrder', 'createdAt', 'updatedAt'])
      .default('priority'),
    order: z.enum(['asc', 'desc']).default('desc'),
    limit: z.number().int().min(1).max(100).default(25),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/tasks/search', input, signal)
})

export const getTaskTool = defineTool({
  name: 'get_task',
  title: 'Get task details',
  description: 'Fetch full task details (including full Markdown description and extracted links) by UUID (GET /tasks/{id}).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({ id: z.uuid().describe('Task UUID.') }),
  execute: (client, input, signal) => client.get(`/tasks/${input.id}`, undefined, signal)
})

export const createTaskTool = defineTool({
  name: 'create_task',
  title: 'Create task',
  description:
    'Create a new task inside an Area of Life (POST /tasks). Resolve areaId first via get_workspace_context or list_areas. Uses forgiving defaults so only areaId and title are required.',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    areaId: z.uuid().describe('Owning Area of Life UUID.'),
    title: z.string().min(1).max(1000).describe('Task title.'),
    goalId: z.uuid().nullable().default(null).describe('Optional Goal UUID.'),
    description: z.string().max(50000).nullable().default(null).describe('Markdown notes or details.'),
    status: z.enum(['now', 'later', 'next', 'started', 'waiting', 'completed']).default('now').describe('Workflow bucket.'),
    motivation: z.enum(['must', 'should', 'want']).nullable().default(null).describe('Must / Should / Want priority tier.'),
    eisenhowerQuadrant: z.enum(['do_now', 'delegate', 'do_later', 'avoid']).nullable().default(null),
    isImportant: z.boolean().default(false),
    isUrgent: z.boolean().default(false),
    plannedDate: isoDate.nullable().default(null).describe('Plan Your Days bucket date (YYYY-MM-DD).'),
    priority: z.number().int().min(-100).max(100).default(0).describe('Priority rank (-100 to 100; higher surfaces earlier).'),
    estimateMinutes: z.number().int().min(1).max(10080).nullable().default(null).describe('Estimated duration in minutes.'),
    progressPercent: z.number().int().min(0).max(100).default(0),
    scheduledDate: isoDate.nullable().default(null).describe('Optional deferred future reminder date (YYYY-MM-DD).'),
    isPinned: z.boolean().default(false),
    recurrenceRule: z.string().max(200).nullable().default(null),
    source: z.string().max(64).nullable().default('mcp'),
    sourceId: z.string().max(255).nullable().default(null),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).nullable().default(null)
  }),
  execute: (client, input, signal) =>
    client.post(
      '/tasks',
      {
        ...input,
        extractedLinksJson: '[]',
        agedFromAt: Date.now(),
        surfacedAt: null,
        justCameUp: false,
        isCompleted: input.status === 'completed',
        completedAt: input.status === 'completed' ? Date.now() : null,
        sortOrder: 0
      },
      signal
    )
})

export const updateTaskTool = defineTool({
  name: 'update_task',
  title: 'Update task',
  description: 'Partially update a task by UUID (status, priority, estimateMinutes, progressPercent, goalId, description, etc.) (PATCH /tasks/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    id: z.uuid().describe('Task UUID.'),
    areaId: z.uuid().optional(),
    goalId: z.uuid().nullable().optional(),
    title: z.string().min(1).max(1000).optional(),
    description: z.string().max(50000).nullable().optional(),
    status: z.enum(['now', 'later', 'next', 'started', 'waiting', 'completed']).optional(),
    motivation: z.enum(['must', 'should', 'want']).nullable().optional(),
    eisenhowerQuadrant: z.enum(['do_now', 'delegate', 'do_later', 'avoid']).nullable().optional(),
    isImportant: z.boolean().optional(),
    isUrgent: z.boolean().optional(),
    plannedDate: isoDate.nullable().optional(),
    priority: z.number().int().min(-100).max(100).optional(),
    estimateMinutes: z.number().int().min(1).max(10080).nullable().optional(),
    progressPercent: z.number().int().min(0).max(100).optional(),
    scheduledDate: isoDate.nullable().optional(),
    isPinned: z.boolean().optional(),
    recurrenceRule: z.string().max(200).nullable().optional()
  }),
  execute: (client, input, signal) => {
    const { id, ...changes } = input
    if (Object.values(changes).every((v) => v === undefined)) throw new Error('At least one field to update must be provided.')
    return client.patch(`/tasks/${id}`, changes, signal)
  }
})

export const deleteTaskTool = defineTool({
  name: 'delete_task',
  title: 'Delete task',
  description: 'Permanently delete a task by UUID (DELETE /tasks/{id}). Confirm with the user first.',
  scope: 'lifetask:admin',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({ id: z.uuid().describe('Task UUID to delete.') }),
  execute: (client, input, signal) => client.delete(`/tasks/${input.id}`, signal)
})

export const completeTaskTool = defineTool({
  name: 'complete_task',
  title: 'Complete or reopen task',
  description:
    'Mark a task completed (or reopen it with completed=false), automatically finishing running focus timers and scheduled today time blocks (POST /task-workflows/tasks/{id}/complete).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    id: z.uuid().describe('Task UUID.'),
    completed: z.boolean().default(true).describe('True to mark completed; false to reopen into "now".')
  }),
  execute: (client, input, signal) => client.post(`/task-workflows/tasks/${input.id}/complete`, { completed: input.completed }, signal)
})

export const deferTaskTool = defineTool({
  name: 'defer_task',
  title: 'Defer task to future date',
  description:
    'Hide a task in Later until a future scheduledDate (YYYY-MM-DD); when surfaced on arrival, its age resets so future reminders do not accrue guilt (POST /task-workflows/tasks/{id}/defer).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    id: z.uuid().describe('Task UUID.'),
    scheduledDate: isoDate.describe('Future date (YYYY-MM-DD) when the task should surface.')
  }),
  execute: (client, input, signal) => client.post(`/task-workflows/tasks/${input.id}/defer`, { scheduledDate: input.scheduledDate }, signal)
})

export const duplicateTaskTool = defineTool({
  name: 'duplicate_task',
  title: 'Duplicate task with subtasks',
  description: 'Clone a task and all of its nested subtasks atomically (POST /task-workflows/tasks/{id}/duplicate).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({ id: z.uuid().describe('Source task UUID.') }),
  execute: (client, input, signal) => client.post(`/task-workflows/tasks/${input.id}/duplicate`, {}, signal)
})

export const surfaceDueTasksTool = defineTool({
  name: 'surface_due_tasks',
  title: 'Surface due deferred tasks',
  description: 'Move deferred tasks whose scheduledDate has arrived into the "just came up" triage state and reset their age (POST /task-workflows/surface-due).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    today: isoDate.optional().describe('Optional YYYY-MM-DD date override.')
  }),
  execute: (client, input, signal) => client.post('/task-workflows/surface-due', input, signal)
})

export const listTaskSubtasksTool = defineTool({
  name: 'list_task_subtasks',
  title: 'List task subtasks',
  description: 'List or search checklist subtasks belonging to a task (GET /task-subtasks/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    taskId: z.uuid().optional().describe('Parent Task UUID.'),
    parentSubtaskId: z.uuid().optional().describe('Optional parent subtask UUID for nested checklists.'),
    q: z.string().trim().max(200).default(''),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/task-subtasks/search', { ...input, sort: 'sortOrder', order: 'asc' }, signal)
})

export const upsertTaskSubtaskTool = defineTool({
  name: 'upsert_task_subtask',
  title: 'Create or update task subtask',
  description: 'Create a new subtask (omit id) or update an existing subtask checklist item (provide id) on a task.',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.uuid().optional().describe('Existing subtask UUID when updating; omit to create.'),
    taskId: z.uuid().optional().describe('Required when creating: parent Task UUID.'),
    parentSubtaskId: z.uuid().nullable().optional(),
    title: z.string().min(1).max(1000).optional().describe('Subtask checklist label (required when creating).'),
    isCompleted: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional()
  }),
  execute: (client, input, signal) => {
    if (input.id !== undefined) {
      const { id, ...changes } = input
      const payload = {
        ...changes,
        ...(changes.isCompleted !== undefined ? { completedAt: changes.isCompleted ? Date.now() : null } : {})
      }
      if (Object.values(payload).every((v) => v === undefined)) throw new Error('At least one field to update must be provided.')
      return client.patch(`/task-subtasks/${id}`, payload, signal)
    }
    if (!input.taskId || !input.title) throw new Error('taskId and title are required when creating a subtask.')
    const completed = input.isCompleted ?? false
    return client.post(
      '/task-subtasks',
      {
        taskId: input.taskId,
        parentSubtaskId: input.parentSubtaskId ?? null,
        title: input.title,
        isCompleted: completed,
        completedAt: completed ? Date.now() : null,
        sortOrder: input.sortOrder ?? 0,
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
  }
})

export const deleteTaskSubtaskTool = defineTool({
  name: 'delete_task_subtask',
  title: 'Delete task subtask',
  description: 'Permanently delete a task subtask by UUID (DELETE /task-subtasks/{id}). Confirm with the user first.',
  scope: 'lifetask:admin',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({ id: z.uuid().describe('Subtask UUID to delete.') }),
  execute: (client, input, signal) => client.delete(`/task-subtasks/${input.id}`, signal)
})

export const manageFocusTimerTool = defineTool({
  name: 'manage_focus_timer',
  title: 'Manage cloud-synced focus timer',
  description:
    'Start a Pomodoro-lite focus timer on a task (action="start", moves task to started and cancels previous running timer), complete it (action="complete"), or cancel it (action="cancel").',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    action: z.enum(['start', 'complete', 'cancel']).describe('Timer operation.'),
    taskId: z.uuid().optional().describe('Required for action="start": target Task UUID.'),
    durationMinutes: z.number().int().min(1).max(240).optional().describe('Optional duration override for action="start" (defaults to user preference / 25m).'),
    deviceLabel: z.string().max(120).optional().describe('Optional device label for action="start".'),
    sessionId: z.uuid().optional().describe('Required for action="complete" or "cancel": FocusSession UUID.')
  }),
  execute: (client, input, signal) => {
    if (input.action === 'start') {
      if (!input.taskId) throw new Error('taskId is required when action is "start".')
      return client.post(
        '/task-workflows/focus/start',
        {
          taskId: input.taskId,
          ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
          ...(input.deviceLabel !== undefined ? { deviceLabel: input.deviceLabel } : {})
        },
        signal
      )
    }
    if (!input.sessionId) throw new Error(`sessionId is required when action is "${input.action}".`)
    return client.post(`/task-workflows/focus/${input.sessionId}/${input.action}`, {}, signal)
  }
})

export const taskTools: readonly LifetaskToolDefinition[] = [
  getPrioritizedTasksTool,
  getNextTasksOverviewTool,
  getLogbookTool,
  searchTasksTool,
  getTaskTool,
  createTaskTool,
  updateTaskTool,
  deleteTaskTool,
  completeTaskTool,
  deferTaskTool,
  duplicateTaskTool,
  surfaceDueTasksTool,
  listTaskSubtasksTool,
  upsertTaskSubtaskTool,
  deleteTaskSubtaskTool,
  manageFocusTimerTool
]
