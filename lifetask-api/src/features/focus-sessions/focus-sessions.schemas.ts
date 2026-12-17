import { z } from 'zod'

export const createFocusSessionSchema = z.object({
  taskId: z.string().min(1).max(36),
  areaId: z.string().min(1).max(36),
  durationMinutes: z.number().int().min(1).max(240),
  status: z.string().min(1).max(32),
  startedAt: z.number().int().min(0),
  endsAt: z.number().int().min(0),
  pausedRemainingMs: z.number().int().min(0).nullable().default(null),
  endedAt: z.number().int().min(0).nullable().default(null),
  deviceLabel: z.string().max(120).nullable().default(null),
  bellEnabled: z.boolean()
})

export const updateFocusSessionSchema = z
  .object({
    taskId: z.string().min(1).max(36).optional(),
    areaId: z.string().min(1).max(36).optional(),
    durationMinutes: z.number().int().min(1).max(240).optional(),
    status: z.string().min(1).max(32).optional(),
    startedAt: z.number().int().min(0).optional(),
    endsAt: z.number().int().min(0).optional(),
    pausedRemainingMs: z.number().int().min(0).nullable().optional(),
    endedAt: z.number().int().min(0).nullable().optional(),
    deviceLabel: z.string().max(120).nullable().optional(),
    bellEnabled: z.boolean().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const focusSessionIdSchema = z.object({ id: z.uuid() })

export const listFocusSessionsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type FocusSessionAttributes = z.infer<typeof createFocusSessionSchema>
export type FocusSessionChanges = z.infer<typeof updateFocusSessionSchema>

export interface FocusSession extends FocusSessionAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface FocusSessionIdInput {
  id: string
}

export interface UpdateFocusSessionInput {
  id: string
  changes: FocusSessionChanges
}

export interface ListFocusSessionsInput {
  limit: number
  offset: number
}

export interface FocusSessionList {
  items: FocusSession[]
  limit: number
  offset: number
}

export const searchFocusSessionsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["startedAt","endsAt","createdAt","updatedAt"]).default('startedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  taskId: z.string().min(1).max(36).optional(),
  areaId: z.string().min(1).max(36).optional(),
  status: z.string().min(1).max(32).optional()
}).strict()

export type SearchFocusSessionsInput = z.infer<typeof searchFocusSessionsSchema>
export interface FocusSessionsSearchResult {
  items: FocusSession[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
