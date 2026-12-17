import { z } from 'zod'

export const createTaskSchema = z.object({
  areaId: z.string().min(1).max(36),
  goalId: z.string().max(36).nullable().default(null),
  title: z.string().min(1).max(1000),
  description: z.string().max(50000).nullable().default(null),
  extractedLinksJson: z.string().max(10000).nullable().default(null),
  status: z.string().min(1).max(32),
  motivation: z.string().max(32).nullable().default(null),
  eisenhowerQuadrant: z.string().max(32).nullable().default(null),
  isImportant: z.boolean(),
  isUrgent: z.boolean(),
  plannedDate: z.string().max(32).nullable().default(null),
  priority: z.number().int().min(-100).max(100),
  agedFromAt: z.number().int().min(0),
  estimateMinutes: z.number().int().min(1).max(10080).nullable().default(null),
  progressPercent: z.number().int().min(0).max(100),
  scheduledDate: z.string().max(32).nullable().default(null),
  surfacedAt: z.number().int().min(0).nullable().default(null),
  justCameUp: z.boolean(),
  isPinned: z.boolean(),
  isCompleted: z.boolean(),
  completedAt: z.number().int().min(0).nullable().default(null),
  recurrenceRule: z.string().max(200).nullable().default(null),
  source: z.string().max(64).nullable().default(null),
  sourceId: z.string().max(255).nullable().default(null),
  sortOrder: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateTaskSchema = z
  .object({
    areaId: z.string().min(1).max(36).optional(),
    goalId: z.string().max(36).nullable().optional(),
    title: z.string().min(1).max(1000).optional(),
    description: z.string().max(50000).nullable().optional(),
    extractedLinksJson: z.string().max(10000).nullable().optional(),
    status: z.string().min(1).max(32).optional(),
    motivation: z.string().max(32).nullable().optional(),
    eisenhowerQuadrant: z.string().max(32).nullable().optional(),
    isImportant: z.boolean().optional(),
    isUrgent: z.boolean().optional(),
    plannedDate: z.string().max(32).nullable().optional(),
    priority: z.number().int().min(-100).max(100).optional(),
    agedFromAt: z.number().int().min(0).optional(),
    estimateMinutes: z.number().int().min(1).max(10080).nullable().optional(),
    progressPercent: z.number().int().min(0).max(100).optional(),
    scheduledDate: z.string().max(32).nullable().optional(),
    surfacedAt: z.number().int().min(0).nullable().optional(),
    justCameUp: z.boolean().optional(),
    isPinned: z.boolean().optional(),
    isCompleted: z.boolean().optional(),
    completedAt: z.number().int().min(0).nullable().optional(),
    recurrenceRule: z.string().max(200).nullable().optional(),
    source: z.string().max(64).nullable().optional(),
    sourceId: z.string().max(255).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const taskIdSchema = z.object({ id: z.uuid() })

export const listTasksSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type TaskAttributes = z.infer<typeof createTaskSchema>
export type TaskChanges = z.infer<typeof updateTaskSchema>

export interface Task extends TaskAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface TaskIdInput {
  id: string
}

export interface UpdateTaskInput {
  id: string
  changes: TaskChanges
}

export interface ListTasksInput {
  limit: number
  offset: number
}

export interface TaskList {
  items: Task[]
  limit: number
  offset: number
}

export const searchTasksSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["priority","agedFromAt","estimateMinutes","progressPercent","completedAt","plannedDate","scheduledDate","sortOrder","createdAt","updatedAt"]).default('priority'),
  order: z.enum(['asc', 'desc']).default('desc'),
  areaId: z.string().min(1).max(36).optional(),
  goalId: z.string().min(1).max(36).optional(),
  status: z.string().min(1).max(32).optional(),
  motivation: z.string().min(1).max(32).optional(),
  eisenhowerQuadrant: z.string().min(1).max(32).optional(),
  plannedDate: z.string().min(1).max(32).optional(),
  scheduledDate: z.string().min(1).max(32).optional(),
  source: z.string().min(1).max(64).optional()
}).strict()

export type SearchTasksInput = z.infer<typeof searchTasksSchema>
export interface TasksSearchResult {
  items: Task[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
