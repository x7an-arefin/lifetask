import { z } from 'zod'

export const createGoalSchema = z.object({
  areaId: z.string().min(1).max(36),
  title: z.string().min(1).max(500),
  description: z.string().max(10000).nullable().default(null),
  icon: z.string().max(64).nullable().default(null),
  color: z.string().max(32).nullable().default(null),
  dueDate: z.string().max(32).nullable().default(null),
  status: z.string().min(1).max(32),
  completedAt: z.number().int().min(0).nullable().default(null),
  sortOrder: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateGoalSchema = z
  .object({
    areaId: z.string().min(1).max(36).optional(),
    title: z.string().min(1).max(500).optional(),
    description: z.string().max(10000).nullable().optional(),
    icon: z.string().max(64).nullable().optional(),
    color: z.string().max(32).nullable().optional(),
    dueDate: z.string().max(32).nullable().optional(),
    status: z.string().min(1).max(32).optional(),
    completedAt: z.number().int().min(0).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const goalIdSchema = z.object({ id: z.uuid() })

export const listGoalsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type GoalAttributes = z.infer<typeof createGoalSchema>
export type GoalChanges = z.infer<typeof updateGoalSchema>

export interface Goal extends GoalAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface GoalIdInput {
  id: string
}

export interface UpdateGoalInput {
  id: string
  changes: GoalChanges
}

export interface ListGoalsInput {
  limit: number
  offset: number
}

export interface GoalList {
  items: Goal[]
  limit: number
  offset: number
}

export const searchGoalsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["sortOrder","dueDate","createdAt","updatedAt"]).default('sortOrder'),
  order: z.enum(['asc', 'desc']).default('desc'),
  areaId: z.string().min(1).max(36).optional(),
  status: z.string().min(1).max(32).optional()
}).strict()

export type SearchGoalsInput = z.infer<typeof searchGoalsSchema>
export interface GoalsSearchResult {
  items: Goal[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
