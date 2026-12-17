import { z } from 'zod'

export const createSyncDeviceSchema = z.object({
  deviceKey: z.string().min(1).max(96),
  deviceName: z.string().min(1).max(120),
  platform: z.string().min(1).max(32),
  appVersion: z.string().max(32).nullable().default(null),
  lastSyncVersion: z.number().int().min(0),
  lastSeenAt: z.number().int().min(0),
  isRevoked: z.boolean()
})

export const updateSyncDeviceSchema = z
  .object({
    deviceKey: z.string().min(1).max(96).optional(),
    deviceName: z.string().min(1).max(120).optional(),
    platform: z.string().min(1).max(32).optional(),
    appVersion: z.string().max(32).nullable().optional(),
    lastSyncVersion: z.number().int().min(0).optional(),
    lastSeenAt: z.number().int().min(0).optional(),
    isRevoked: z.boolean().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const syncDeviceIdSchema = z.object({ id: z.uuid() })

export const listSyncDevicesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type SyncDeviceAttributes = z.infer<typeof createSyncDeviceSchema>
export type SyncDeviceChanges = z.infer<typeof updateSyncDeviceSchema>

export interface SyncDevice extends SyncDeviceAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface SyncDeviceIdInput {
  id: string
}

export interface UpdateSyncDeviceInput {
  id: string
  changes: SyncDeviceChanges
}

export interface ListSyncDevicesInput {
  limit: number
  offset: number
}

export interface SyncDeviceList {
  items: SyncDevice[]
  limit: number
  offset: number
}

export const searchSyncDevicesSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["lastSeenAt","lastSyncVersion","createdAt"]).default('lastSeenAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  platform: z.string().min(1).max(32).optional()
}).strict()

export type SearchSyncDevicesInput = z.infer<typeof searchSyncDevicesSchema>
export interface SyncDevicesSearchResult {
  items: SyncDevice[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
