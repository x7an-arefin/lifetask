import { z } from 'zod'

export const createSyncChangeSchema = z.object({
  deviceId: z.string().min(1).max(64),
  entityType: z.string().min(1).max(48),
  entityId: z.string().min(1).max(64),
  operation: z.string().min(1).max(32),
  version: z.number().int().min(1),
  encryptedDelta: z.string().max(100000),
  encryptionNonce: z.string().min(1).max(64),
  isTombstone: z.boolean()
})

export const updateSyncChangeSchema = z
  .object({
    deviceId: z.string().min(1).max(64).optional(),
    entityType: z.string().min(1).max(48).optional(),
    entityId: z.string().min(1).max(64).optional(),
    operation: z.string().min(1).max(32).optional(),
    version: z.number().int().min(1).optional(),
    encryptedDelta: z.string().max(100000).optional(),
    encryptionNonce: z.string().min(1).max(64).optional(),
    isTombstone: z.boolean().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const syncChangeIdSchema = z.object({ id: z.uuid() })

export const listSyncChangesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type SyncChangeAttributes = z.infer<typeof createSyncChangeSchema>
export type SyncChangeChanges = z.infer<typeof updateSyncChangeSchema>

export interface SyncChange extends SyncChangeAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface SyncChangeIdInput {
  id: string
}

export interface UpdateSyncChangeInput {
  id: string
  changes: SyncChangeChanges
}

export interface ListSyncChangesInput {
  limit: number
  offset: number
}

export interface SyncChangeList {
  items: SyncChange[]
  limit: number
  offset: number
}

export const searchSyncChangesSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["version","createdAt"]).default('version'),
  order: z.enum(['asc', 'desc']).default('desc'),
  deviceId: z.string().min(1).max(64).optional(),
  entityType: z.string().min(1).max(48).optional(),
  operation: z.string().min(1).max(32).optional()
}).strict()

export type SearchSyncChangesInput = z.infer<typeof searchSyncChangesSchema>
export interface SyncChangesSearchResult {
  items: SyncChange[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
