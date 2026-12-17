import { z } from 'zod'

export const createWellbeingCheckinSchema = z.object({
  checkinDate: z.string().min(1).max(32),
  moodScore: z.number().int().min(1).max(5).nullable().default(null),
  energyScore: z.number().int().min(1).max(5).nullable().default(null),
  stressScore: z.number().int().min(1).max(5).nullable().default(null),
  emotionsJson: z.string().max(10000).nullable().default(null),
  note: z.string().max(10000).nullable().default(null),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateWellbeingCheckinSchema = z
  .object({
    checkinDate: z.string().min(1).max(32).optional(),
    moodScore: z.number().int().min(1).max(5).nullable().optional(),
    energyScore: z.number().int().min(1).max(5).nullable().optional(),
    stressScore: z.number().int().min(1).max(5).nullable().optional(),
    emotionsJson: z.string().max(10000).nullable().optional(),
    note: z.string().max(10000).nullable().optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const wellbeingCheckinIdSchema = z.object({ id: z.uuid() })

export const listWellbeingCheckinsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type WellbeingCheckinAttributes = z.infer<typeof createWellbeingCheckinSchema>
export type WellbeingCheckinChanges = z.infer<typeof updateWellbeingCheckinSchema>

export interface WellbeingCheckin extends WellbeingCheckinAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface WellbeingCheckinIdInput {
  id: string
}

export interface UpdateWellbeingCheckinInput {
  id: string
  changes: WellbeingCheckinChanges
}

export interface ListWellbeingCheckinsInput {
  limit: number
  offset: number
}

export interface WellbeingCheckinList {
  items: WellbeingCheckin[]
  limit: number
  offset: number
}

export const searchWellbeingCheckinsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["checkinDate","moodScore","energyScore","stressScore","createdAt","updatedAt"]).default('checkinDate'),
  order: z.enum(['asc', 'desc']).default('desc'),
  checkinDate: z.string().min(1).max(32).optional()
}).strict()

export type SearchWellbeingCheckinsInput = z.infer<typeof searchWellbeingCheckinsSchema>
export interface WellbeingCheckinsSearchResult {
  items: WellbeingCheckin[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
