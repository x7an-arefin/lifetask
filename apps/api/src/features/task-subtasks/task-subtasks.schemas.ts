import { z } from 'zod'

export const createTaskSubtaskSchema = z.object({
  taskId: z.string().min(1).max(36),
  parentSubtaskId: z.string().max(36).nullable().default(null),
  title: z.string().min(1).max(1000),
  isCompleted: z.boolean(),
  completedAt: z.number().int().min(0).nullable().default(null),
  sortOrder: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateTaskSubtaskSchema = z
  .object({
    taskId: z.string().min(1).max(36).optional(),
    parentSubtaskId: z.string().max(36).nullable().optional(),
    title: z.string().min(1).max(1000).optional(),
    isCompleted: z.boolean().optional(),
    completedAt: z.number().int().min(0).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const taskSubtaskIdSchema = z.object({ id: z.uuid() })

export const listTaskSubtasksSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type TaskSubtaskAttributes = z.infer<typeof createTaskSubtaskSchema>
export type TaskSubtaskChanges = z.infer<typeof updateTaskSubtaskSchema>

export interface TaskSubtask extends TaskSubtaskAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface TaskSubtaskIdInput {
  id: string
}

export interface UpdateTaskSubtaskInput {
  id: string
  changes: TaskSubtaskChanges
}

export interface ListTaskSubtasksInput {
  limit: number
  offset: number
}

export interface TaskSubtaskList {
  items: TaskSubtask[]
  limit: number
  offset: number
}

export const searchTaskSubtasksSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["sortOrder","createdAt","updatedAt"]).default('sortOrder'),
  order: z.enum(['asc', 'desc']).default('desc'),
  taskId: z.string().min(1).max(36).optional(),
  parentSubtaskId: z.string().min(1).max(36).optional()
}).strict()

export type SearchTaskSubtasksInput = z.infer<typeof searchTaskSubtasksSchema>
export interface TaskSubtasksSearchResult {
  items: TaskSubtask[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
