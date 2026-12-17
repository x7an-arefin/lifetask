import { z } from 'zod'

export const createTimeBlockSchema = z.object({
  itemType: z.string().min(1).max(32),
  itemId: z.string().max(36).nullable().default(null),
  title: z.string().max(500).nullable().default(null),
  blockDate: z.string().min(1).max(32),
  startMinute: z.number().int().min(0).max(1439),
  durationMinutes: z.number().int().min(5).max(1440),
  color: z.string().min(1).max(32),
  status: z.string().min(1).max(32),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateTimeBlockSchema = z
  .object({
    itemType: z.string().min(1).max(32).optional(),
    itemId: z.string().max(36).nullable().optional(),
    title: z.string().max(500).nullable().optional(),
    blockDate: z.string().min(1).max(32).optional(),
    startMinute: z.number().int().min(0).max(1439).optional(),
    durationMinutes: z.number().int().min(5).max(1440).optional(),
    color: z.string().min(1).max(32).optional(),
    status: z.string().min(1).max(32).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const timeBlockIdSchema = z.object({ id: z.uuid() })

export const listTimeBlocksSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type TimeBlockAttributes = z.infer<typeof createTimeBlockSchema>
export type TimeBlockChanges = z.infer<typeof updateTimeBlockSchema>

export interface TimeBlock extends TimeBlockAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface TimeBlockIdInput {
  id: string
}

export interface UpdateTimeBlockInput {
  id: string
  changes: TimeBlockChanges
}

export interface ListTimeBlocksInput {
  limit: number
  offset: number
}

export interface TimeBlockList {
  items: TimeBlock[]
  limit: number
  offset: number
}

export const searchTimeBlocksSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["blockDate","startMinute","durationMinutes","createdAt"]).default('blockDate'),
  order: z.enum(['asc', 'desc']).default('desc'),
  blockDate: z.string().min(1).max(32).optional(),
  itemType: z.string().min(1).max(32).optional(),
  itemId: z.string().min(1).max(36).optional(),
  status: z.string().min(1).max(32).optional()
}).strict()

export type SearchTimeBlocksInput = z.infer<typeof searchTimeBlocksSchema>
export interface TimeBlocksSearchResult {
  items: TimeBlock[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
