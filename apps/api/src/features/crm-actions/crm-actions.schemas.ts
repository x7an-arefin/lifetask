import { z } from 'zod'

export const overdueQuerySchema = z
  .object({
    asOf: z.coerce.number().int().min(0).optional()
  })
  .strict()

export const contactIdParamSchema = z.object({ id: z.uuid() })

export const reconnectBodySchema = z
  .object({
    reconnectedAt: z.number().int().min(0).optional(),
    memoryContent: z.string().max(50000).optional(),
    kind: z.enum(['memory', 'note', 'checkin', 'gift']).default('checkin'),
    isHappyMemory: z.boolean().default(false),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).optional()
  })
  .strict()

export const birthdaysQuerySchema = z
  .object({
    daysAhead: z.coerce.number().int().min(1).max(366).default(30),
    asOf: z.coerce.number().int().min(0).optional()
  })
  .strict()

export type OverdueQuery = z.infer<typeof overdueQuerySchema>
export type ReconnectInput = {
  id: string
  reconnectedAt?: number
  memoryContent?: string
  kind: 'memory' | 'note' | 'checkin' | 'gift'
  isHappyMemory: boolean
  isEncrypted: boolean
  encryptionNonce?: string
}
export type BirthdaysQuery = z.infer<typeof birthdaysQuerySchema>

export interface OverdueContactsOutput {
  asOf: number
  overdueCount: number
  items: Array<{
    id: string
    firstName: string
    lastName: string | null
    category: string
    intention: string
    avatarColor: string
    reconnectCadence: string | null
    lastConnectedAt: number | null
    nextReconnectAt: number
    overdueDays: number
    isEncrypted: boolean
  }>
}

export interface ReconnectOutput {
  contactId: string
  lastConnectedAt: number
  nextReconnectAt: number | null
  intervalDays: number | null
  memoryId: string | null
}

export interface UpcomingBirthdaysOutput {
  daysAhead: number
  items: Array<{
    id: string
    firstName: string
    lastName: string | null
    birthday: string
    daysUntil: number
    avatarColor: string
    isEncrypted: boolean
  }>
}
