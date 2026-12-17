import { z } from 'zod'

export const createHabitSchema = z.object({
  groupId: z.string().max(36).nullable().default(null),
  name: z.string().min(1).max(500),
  description: z.string().max(10000).nullable().default(null),
  color: z.string().min(1).max(32),
  period: z.string().min(1).max(32),
  trackingMode: z.string().min(1).max(32),
  targetCount: z.number().int().min(1).max(1000),
  polarity: z.string().min(1).max(32),
  daysOfWeek: z.string().min(1).max(64),
  scheduledTime: z.string().max(32).nullable().default(null),
  timeNeededMinutes: z.number().int().min(1).max(480).nullable().default(null),
  reminderTimesJson: z.string().max(500).nullable().default(null),
  currentStreak: z.number().int().min(0),
  recordStreak: z.number().int().min(0),
  isArchived: z.boolean(),
  sortOrder: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateHabitSchema = z
  .object({
    groupId: z.string().max(36).nullable().optional(),
    name: z.string().min(1).max(500).optional(),
    description: z.string().max(10000).nullable().optional(),
    color: z.string().min(1).max(32).optional(),
    period: z.string().min(1).max(32).optional(),
    trackingMode: z.string().min(1).max(32).optional(),
    targetCount: z.number().int().min(1).max(1000).optional(),
    polarity: z.string().min(1).max(32).optional(),
    daysOfWeek: z.string().min(1).max(64).optional(),
    scheduledTime: z.string().max(32).nullable().optional(),
    timeNeededMinutes: z.number().int().min(1).max(480).nullable().optional(),
    reminderTimesJson: z.string().max(500).nullable().optional(),
    currentStreak: z.number().int().min(0).optional(),
    recordStreak: z.number().int().min(0).optional(),
    isArchived: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const habitIdSchema = z.object({ id: z.uuid() })

export const listHabitsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type HabitAttributes = z.infer<typeof createHabitSchema>
export type HabitChanges = z.infer<typeof updateHabitSchema>

export interface Habit extends HabitAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface HabitIdInput {
  id: string
}

export interface UpdateHabitInput {
  id: string
  changes: HabitChanges
}

export interface ListHabitsInput {
  limit: number
  offset: number
}

export interface HabitList {
  items: Habit[]
  limit: number
  offset: number
}

export const searchHabitsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["sortOrder","currentStreak","recordStreak","createdAt","updatedAt"]).default('sortOrder'),
  order: z.enum(['asc', 'desc']).default('desc'),
  groupId: z.string().min(1).max(36).optional(),
  period: z.string().min(1).max(32).optional(),
  trackingMode: z.string().min(1).max(32).optional(),
  polarity: z.string().min(1).max(32).optional(),
  color: z.string().min(1).max(32).optional()
}).strict()

export type SearchHabitsInput = z.infer<typeof searchHabitsSchema>
export interface HabitsSearchResult {
  items: Habit[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
