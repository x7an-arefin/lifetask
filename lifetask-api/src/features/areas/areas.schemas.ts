import { z } from 'zod'

export const createAreaSchema = z.object({
  name: z.string().min(1).max(500),
  description: z.string().max(10000).nullable().default(null),
  icon: z.string().max(64).nullable().default(null),
  color: z.string().min(1).max(32),
  workflow: z.string().min(1).max(32),
  defaultSection: z.string().min(1).max(32),
  wipLimit: z.number().int().min(0).max(500).nullable().default(null),
  showBadgeCount: z.boolean(),
  isInbox: z.boolean(),
  isArchived: z.boolean(),
  sortOrder: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateAreaSchema = z
  .object({
    name: z.string().min(1).max(500).optional(),
    description: z.string().max(10000).nullable().optional(),
    icon: z.string().max(64).nullable().optional(),
    color: z.string().min(1).max(32).optional(),
    workflow: z.string().min(1).max(32).optional(),
    defaultSection: z.string().min(1).max(32).optional(),
    wipLimit: z.number().int().min(0).max(500).nullable().optional(),
    showBadgeCount: z.boolean().optional(),
    isInbox: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const areaIdSchema = z.object({ id: z.uuid() })

export const listAreasSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type AreaAttributes = z.infer<typeof createAreaSchema>
export type AreaChanges = z.infer<typeof updateAreaSchema>

export interface Area extends AreaAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface AreaIdInput {
  id: string
}

export interface UpdateAreaInput {
  id: string
  changes: AreaChanges
}

export interface ListAreasInput {
  limit: number
  offset: number
}

export interface AreaList {
  items: Area[]
  limit: number
  offset: number
}

export const searchAreasSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["sortOrder","name","createdAt","updatedAt"]).default('sortOrder'),
  order: z.enum(['asc', 'desc']).default('desc'),
  workflow: z.string().min(1).max(32).optional(),
  color: z.string().min(1).max(32).optional()
}).strict()

export type SearchAreasInput = z.infer<typeof searchAreasSchema>
export interface AreasSearchResult {
  items: Area[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
