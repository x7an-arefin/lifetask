import { z } from 'zod'
import { defineTool, type LifetaskToolDefinition } from '../types.js'

const workflowEnum = z.enum(['now_later', 'kanban', 'priority_list', 'plan_your_days', 'must_should_want', 'eisenhower_matrix'])

export const listAreasTool = defineTool({
  name: 'list_areas',
  title: 'List Areas of Life',
  description: 'Search and list Areas of Life owned by the signed-in user with workflow and color facets (GET /areas/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    q: z.string().trim().max(200).default('').describe('Optional search text across area names and descriptions.'),
    workflow: workflowEnum.optional().describe('Filter by workflow type.'),
    color: z.string().max(32).optional().describe('Filter by palette color.'),
    sort: z.enum(['sortOrder', 'name', 'createdAt', 'updatedAt']).default('sortOrder').describe('Sort field.'),
    order: z.enum(['asc', 'desc']).default('asc').describe('Sort direction.'),
    limit: z.number().int().min(1).max(100).default(50).describe('Page size (1-100).'),
    offset: z.number().int().min(0).default(0).describe('Pagination offset.')
  }),
  execute: (client, input, signal) => client.get('/areas/search', input, signal)
})

export const createAreaTool = defineTool({
  name: 'create_area',
  title: 'Create Area of Life',
  description: 'Create a new Area of Life workspace (e.g., Personal Life, Work, Education) with workflow and WIP configuration (POST /areas).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    name: z.string().min(1).max(500).describe('Area name.'),
    description: z.string().max(10000).nullable().default(null).describe('Optional description.'),
    icon: z.string().max(64).nullable().default(null).describe('Optional icon identifier (e.g., "home", "briefcase", "book").'),
    color: z
      .enum(['blue', 'cyan', 'green', 'lime', 'yellow', 'amber', 'orange', 'coral', 'pink', 'purple'])
      .default('blue')
      .describe('Color swatch.'),
    workflow: workflowEnum.default('now_later').describe('Initial prioritization workflow.'),
    defaultSection: z.string().min(1).max(32).default('now').describe('Default bucket for new tasks (e.g., "now", "later", "next").'),
    wipLimit: z.number().int().min(0).max(500).nullable().default(null).describe('Optional WIP warning threshold for active tasks.'),
    showBadgeCount: z.boolean().default(true).describe('Show active task count badge.'),
    isInbox: z.boolean().default(false).describe('Mark as default inbox triage area.'),
    isArchived: z.boolean().default(false).describe('Archive state.'),
    sortOrder: z.number().int().min(0).default(0).describe('Sidebar display order.'),
    isEncrypted: z.boolean().default(false).describe('Whether text fields contain client E2EE ciphertext.'),
    encryptionNonce: z.string().max(64).nullable().default(null).describe('Base64 NaCl nonce when isEncrypted is true.')
  }),
  execute: (client, input, signal) => client.post('/areas', input, signal)
})

export const updateAreaTool = defineTool({
  name: 'update_area',
  title: 'Update Area of Life',
  description: 'Partially update an Area of Life by UUID (PATCH /areas/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.uuid().describe('Area UUID.'),
    name: z.string().min(1).max(500).optional(),
    description: z.string().max(10000).nullable().optional(),
    icon: z.string().max(64).nullable().optional(),
    color: z.string().min(1).max(32).optional(),
    workflow: workflowEnum.optional(),
    defaultSection: z.string().min(1).max(32).optional(),
    wipLimit: z.number().int().min(0).max(500).nullable().optional(),
    showBadgeCount: z.boolean().optional(),
    isInbox: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional()
  }),
  execute: (client, input, signal) => {
    const { id, ...changes } = input
    if (Object.values(changes).every((v) => v === undefined)) throw new Error('At least one field to update must be provided.')
    return client.patch(`/areas/${id}`, changes, signal)
  }
})

export const deleteAreaTool = defineTool({
  name: 'delete_area',
  title: 'Delete Area of Life',
  description: 'Permanently delete an Area of Life by UUID (DELETE /areas/{id}). Confirm with the user first.',
  scope: 'lifetask:admin',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({ id: z.uuid().describe('Area UUID to delete.') }),
  execute: (client, input, signal) => client.delete(`/areas/${input.id}`, signal)
})

export const switchAreaWorkflowTool = defineTool({
  name: 'switch_area_workflow',
  title: 'Switch Area workflow',
  description:
    'Non-destructively switch an Area between all six LifeTask prioritization workflows (now_later, kanban, priority_list, plan_your_days, must_should_want, eisenhower_matrix) without losing task metadata (POST /task-workflows/areas/{id}/switch-workflow).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    id: z.uuid().describe('Area UUID.'),
    workflow: workflowEnum.describe('Target prioritization methodology.'),
    defaultSection: z.string().min(1).max(32).optional().describe('Optional default section override for new tasks.')
  }),
  execute: (client, input, signal) => {
    const { id, ...body } = input
    return client.post(`/task-workflows/areas/${id}/switch-workflow`, body, signal)
  }
})

export const listGoalsTool = defineTool({
  name: 'list_goals',
  title: 'List Goals',
  description: 'Search and filter Goals/Projects inside Areas of Life (GET /goals/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    q: z.string().trim().max(200).default('').describe('Optional search query across goal title and description.'),
    areaId: z.uuid().optional().describe('Filter by Area UUID.'),
    status: z.enum(['active', 'completed', 'archived']).optional().describe('Filter by goal status.'),
    sort: z.enum(['sortOrder', 'dueDate', 'createdAt', 'updatedAt']).default('sortOrder'),
    order: z.enum(['asc', 'desc']).default('asc'),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/goals/search', input, signal)
})

export const getGoalProgressTool = defineTool({
  name: 'get_goal_progress',
  title: 'Get Goal progress',
  description: 'Compute total tasks, completed tasks, remaining tasks, and completion percentage for a Goal (GET /task-workflows/goals/{id}/progress).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({ id: z.uuid().describe('Goal UUID.') }),
  execute: (client, input, signal) => client.get(`/task-workflows/goals/${input.id}/progress`, undefined, signal)
})

export const createGoalTool = defineTool({
  name: 'create_goal',
  title: 'Create Goal',
  description: 'Create a Goal/Project inside an Area of Life (POST /goals).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    areaId: z.uuid().describe('Owning Area of Life UUID.'),
    title: z.string().min(1).max(500).describe('Goal title.'),
    description: z.string().max(10000).nullable().default(null).describe('Rich Markdown project breakdown.'),
    icon: z.string().max(64).nullable().default(null).describe('Optional vector icon name (e.g., "rocket", "users", "target").'),
    color: z.string().max(32).nullable().default(null).describe('Optional swatch override.'),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null).describe('Optional milestone date (YYYY-MM-DD).'),
    status: z.enum(['active', 'completed', 'archived']).default('active').describe('Initial goal status.'),
    sortOrder: z.number().int().min(0).default(0),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).nullable().default(null)
  }),
  execute: (client, input, signal) => client.post('/goals', { ...input, completedAt: null }, signal)
})

export const updateGoalTool = defineTool({
  name: 'update_goal',
  title: 'Update Goal',
  description: 'Partially update a Goal by UUID (PATCH /goals/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.uuid().describe('Goal UUID.'),
    areaId: z.uuid().optional(),
    title: z.string().min(1).max(500).optional(),
    description: z.string().max(10000).nullable().optional(),
    icon: z.string().max(64).nullable().optional(),
    color: z.string().max(32).nullable().optional(),
    dueDate: z.string().max(32).nullable().optional(),
    status: z.enum(['active', 'completed', 'archived']).optional(),
    completedAt: z.number().int().min(0).nullable().optional(),
    sortOrder: z.number().int().min(0).optional()
  }),
  execute: (client, input, signal) => {
    const { id, ...changes } = input
    if (Object.values(changes).every((v) => v === undefined)) throw new Error('At least one field to update must be provided.')
    return client.patch(`/goals/${id}`, changes, signal)
  }
})

export const deleteGoalSafelyTool = defineTool({
  name: 'delete_goal_safely',
  title: 'Delete Goal safely',
  description:
    'Delete a Goal while explicitly choosing whether to keep remaining tasks (taskAction="unset") or permanently delete them too (taskAction="delete") (POST /task-workflows/goals/{id}/delete). Confirm with the user first.',
  scope: 'lifetask:admin',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.uuid().describe('Goal UUID to delete.'),
    taskAction: z.enum(['unset', 'delete']).default('unset').describe('"unset" preserves tasks; "delete" removes all tasks and subtasks in the goal.')
  }),
  execute: (client, input, signal) => client.post(`/task-workflows/goals/${input.id}/delete`, { taskAction: input.taskAction }, signal)
})

export const areasGoalsTools: readonly LifetaskToolDefinition[] = [
  listAreasTool,
  createAreaTool,
  updateAreaTool,
  deleteAreaTool,
  switchAreaWorkflowTool,
  listGoalsTool,
  getGoalProgressTool,
  createGoalTool,
  updateGoalTool,
  deleteGoalSafelyTool
]
