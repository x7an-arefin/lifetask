import { z } from 'zod'

export const createHabitGroupSchema = z.object({
  name: z.string().min(1).max(255),
  color: z.string().max(32).nullable().default(null),
  isCollapsed: z.boolean(),
  sortOrder: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateHabitGroupSchema = z
  .object({
    name: z.string().min(1).max(255).optional(),
    color: z.string().max(32).nullable().optional(),
    isCollapsed: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const habitGroupIdSchema = z.object({ id: z.uuid() })

export const listHabitGroupsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type HabitGroupAttributes = z.infer<typeof createHabitGroupSchema>
export type HabitGroupChanges = z.infer<typeof updateHabitGroupSchema>

export interface HabitGroup extends HabitGroupAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface HabitGroupIdInput {
  id: string
}

export interface UpdateHabitGroupInput {
  id: string
  changes: HabitGroupChanges
}

export interface ListHabitGroupsInput {
  limit: number
  offset: number
}

export interface HabitGroupList {
  items: HabitGroup[]
  limit: number
  offset: number
}

export const searchHabitGroupsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["sortOrder","name","createdAt"]).default('sortOrder'),
  order: z.enum(['asc', 'desc']).default('desc'),
  color: z.string().min(1).max(32).optional()
}).strict()

export type SearchHabitGroupsInput = z.infer<typeof searchHabitGroupsSchema>
export interface HabitGroupsSearchResult {
  items: HabitGroup[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
