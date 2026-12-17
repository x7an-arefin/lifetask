import { z } from 'zod'

export const createCalendarConnectionSchema = z.object({
  provider: z.string().min(1).max(32),
  displayName: z.string().min(1).max(255),
  encryptedCredentials: z.string().max(10000).nullable().default(null),
  calendarUrl: z.string().max(1000).nullable().default(null),
  color: z.string().min(1).max(32),
  syncMode: z.string().min(1).max(32),
  readOnly: z.boolean(),
  isEnabled: z.boolean(),
  lastSyncedAt: z.number().int().min(0).nullable().default(null),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateCalendarConnectionSchema = z
  .object({
    provider: z.string().min(1).max(32).optional(),
    displayName: z.string().min(1).max(255).optional(),
    encryptedCredentials: z.string().max(10000).nullable().optional(),
    calendarUrl: z.string().max(1000).nullable().optional(),
    color: z.string().min(1).max(32).optional(),
    syncMode: z.string().min(1).max(32).optional(),
    readOnly: z.boolean().optional(),
    isEnabled: z.boolean().optional(),
    lastSyncedAt: z.number().int().min(0).nullable().optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const calendarConnectionIdSchema = z.object({ id: z.uuid() })

export const listCalendarConnectionsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type CalendarConnectionAttributes = z.infer<typeof createCalendarConnectionSchema>
export type CalendarConnectionChanges = z.infer<typeof updateCalendarConnectionSchema>

export interface CalendarConnection extends CalendarConnectionAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface CalendarConnectionIdInput {
  id: string
}

export interface UpdateCalendarConnectionInput {
  id: string
  changes: CalendarConnectionChanges
}

export interface ListCalendarConnectionsInput {
  limit: number
  offset: number
}

export interface CalendarConnectionList {
  items: CalendarConnection[]
  limit: number
  offset: number
}

export const searchCalendarConnectionsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["lastSyncedAt","createdAt","updatedAt"]).default('lastSyncedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  provider: z.string().min(1).max(32).optional(),
  syncMode: z.string().min(1).max(32).optional(),
  color: z.string().min(1).max(32).optional()
}).strict()

export type SearchCalendarConnectionsInput = z.infer<typeof searchCalendarConnectionsSchema>
export interface CalendarConnectionsSearchResult {
  items: CalendarConnection[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
