import { z } from 'zod'
import { isoDatePattern } from '../../shared/lifetask.js'

export const overviewQuerySchema = z
  .object({
    today: z.string().regex(isoDatePattern).optional()
  })
  .strict()

export const globalSearchQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200),
    limitPerModule: z.coerce.number().int().min(1).max(50).default(10)
  })
  .strict()

export const syncPushBodySchema = z
  .object({
    deviceKey: z.string().min(1).max(96),
    changes: z
      .array(
        z
          .object({
            entityType: z.string().min(1).max(48),
            entityId: z.string().min(1).max(64),
            operation: z.enum(['upsert', 'delete']),
            encryptedDelta: z.string().min(1).max(100000),
            encryptionNonce: z.string().min(1).max(64)
          })
          .strict()
      )
      .min(1)
      .max(200)
  })
  .strict()

export const syncPullQuerySchema = z
  .object({
    sinceVersion: z.coerce.number().int().min(0).default(0),
    limit: z.coerce.number().int().min(1).max(500).default(100),
    excludeDeviceKey: z.string().max(96).optional()
  })
  .strict()

export const emptyInputSchema = z.object({}).strict()

export const vaultResetBodySchema = z
  .object({
    confirm: z.literal('WIPE_ENCRYPTED_VAULT')
  })
  .strict()

export type OverviewQuery = z.infer<typeof overviewQuerySchema>
export type GlobalSearchQuery = z.infer<typeof globalSearchQuerySchema>
export type SyncPushInput = z.infer<typeof syncPushBodySchema>
export type SyncPullQuery = z.infer<typeof syncPullQuerySchema>
export type EmptyInput = z.infer<typeof emptyInputSchema>
export type VaultResetInput = z.infer<typeof vaultResetBodySchema>

export interface OverviewOutput {
  today: string
  pendingHabitsCount: number
  overdueRelationshipsCount: number
  justCameUpTasksCount: number
  vaultConfigured: boolean
  activeFocusSession: {
    id: string
    taskId: string
    endsAt: number
    durationMinutes: number
  } | null
}

export interface GlobalSearchOutput {
  query: string
  tasks: Array<{ id: string; areaId: string; title: string; status: string; isCompleted: boolean }>
  goals: Array<{ id: string; areaId: string; title: string; status: string }>
  notes: Array<{ id: string; notebookId: string | null; title: string; isTemplate: boolean }>
  journalEntries: Array<{ id: string; entryDate: string; title: string | null; isHappyMemory: boolean }>
  habits: Array<{ id: string; name: string; color: string; period: string }>
  contacts: Array<{ id: string; firstName: string; lastName: string | null; category: string }>
}

export interface SyncPushOutput {
  acceptedCount: number
  latestVersion: number
  assigned: Array<{ id: string; entityType: string; entityId: string; version: number }>
}

export interface SyncPullOutput {
  sinceVersion: number
  latestVersion: number
  hasMore: boolean
  changes: Array<{
    id: string
    deviceId: string
    entityType: string
    entityId: string
    operation: string
    version: number
    encryptedDelta: string
    encryptionNonce: string
    isTombstone: boolean
    createdAt: number
  }>
}

export interface ExportArchiveOutput {
  schemaVersion: number
  exportedAt: number
  ownerId: string
  counts: Record<string, number>
  data: Record<string, Array<Record<string, unknown>>>
}

export interface VaultResetOutput {
  resetAt: number
  deletedCounts: Record<string, number>
}
