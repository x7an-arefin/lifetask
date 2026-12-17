import { z } from 'zod'

export const createHabitLogSchema = z.object({
  habitId: z.string().min(1).max(36),
  logDate: z.string().min(1).max(32),
  weekKey: z.string().min(1).max(32),
  count: z.number().int().min(0).max(1000),
  status: z.string().min(1).max(32),
  note: z.string().max(500).nullable().default(null),
  source: z.string().max(32).nullable().default(null),
  loggedAt: z.number().int().min(0)
})

export const updateHabitLogSchema = z
  .object({
    habitId: z.string().min(1).max(36).optional(),
    logDate: z.string().min(1).max(32).optional(),
    weekKey: z.string().min(1).max(32).optional(),
    count: z.number().int().min(0).max(1000).optional(),
    status: z.string().min(1).max(32).optional(),
    note: z.string().max(500).nullable().optional(),
    source: z.string().max(32).nullable().optional(),
    loggedAt: z.number().int().min(0).optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const habitLogIdSchema = z.object({ id: z.uuid() })

export const listHabitLogsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type HabitLogAttributes = z.infer<typeof createHabitLogSchema>
export type HabitLogChanges = z.infer<typeof updateHabitLogSchema>

export interface HabitLog extends HabitLogAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface HabitLogIdInput {
  id: string
}

export interface UpdateHabitLogInput {
  id: string
  changes: HabitLogChanges
}

export interface ListHabitLogsInput {
  limit: number
  offset: number
}

export interface HabitLogList {
  items: HabitLog[]
  limit: number
  offset: number
}

export const searchHabitLogsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["logDate","loggedAt","count","createdAt"]).default('logDate'),
  order: z.enum(['asc', 'desc']).default('desc'),
  habitId: z.string().min(1).max(36).optional(),
  logDate: z.string().min(1).max(32).optional(),
  weekKey: z.string().min(1).max(32).optional(),
  status: z.string().min(1).max(32).optional(),
  source: z.string().min(1).max(32).optional()
}).strict()

export type SearchHabitLogsInput = z.infer<typeof searchHabitLogsSchema>
export interface HabitLogsSearchResult {
  items: HabitLog[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
