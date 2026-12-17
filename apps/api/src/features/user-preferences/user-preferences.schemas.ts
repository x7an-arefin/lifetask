import { z } from 'zod'

export const createUserPreferenceSchema = z.object({
  appearance: z.string().min(1).max(32),
  lightAccentColor: z.string().min(1).max(32),
  defaultTaskTimeBlockMinutes: z.number().int().min(5).max(480),
  defaultFocusMinutes: z.number().int().min(1).max(240),
  wipLimit: z.number().int().min(0).max(500),
  highlightNextUrgent: z.boolean(),
  showAreaBadges: z.boolean(),
  timerBellEnabled: z.boolean(),
  extractTaskLinks: z.boolean(),
  dimSidebarWhenIdle: z.boolean(),
  habitGridDensity: z.string().min(1).max(32),
  moodTimeframe: z.string().min(1).max(32),
  journalPinLocked: z.boolean(),
  journalPinHash: z.string().max(128).nullable().default(null),
  contactsPinLocked: z.boolean(),
  contactsPinHash: z.string().max(128).nullable().default(null),
  syncMode: z.string().min(1).max(32),
  syncServerUrl: z.string().max(500).nullable().default(null),
  weatherLocation: z.string().max(120).nullable().default(null),
  weatherUnit: z.string().min(1).max(32),
  timezone: z.string().min(1).max(64)
})

export const updateUserPreferenceSchema = z
  .object({
    appearance: z.string().min(1).max(32).optional(),
    lightAccentColor: z.string().min(1).max(32).optional(),
    defaultTaskTimeBlockMinutes: z.number().int().min(5).max(480).optional(),
    defaultFocusMinutes: z.number().int().min(1).max(240).optional(),
    wipLimit: z.number().int().min(0).max(500).optional(),
    highlightNextUrgent: z.boolean().optional(),
    showAreaBadges: z.boolean().optional(),
    timerBellEnabled: z.boolean().optional(),
    extractTaskLinks: z.boolean().optional(),
    dimSidebarWhenIdle: z.boolean().optional(),
    habitGridDensity: z.string().min(1).max(32).optional(),
    moodTimeframe: z.string().min(1).max(32).optional(),
    journalPinLocked: z.boolean().optional(),
    journalPinHash: z.string().max(128).nullable().optional(),
    contactsPinLocked: z.boolean().optional(),
    contactsPinHash: z.string().max(128).nullable().optional(),
    syncMode: z.string().min(1).max(32).optional(),
    syncServerUrl: z.string().max(500).nullable().optional(),
    weatherLocation: z.string().max(120).nullable().optional(),
    weatherUnit: z.string().min(1).max(32).optional(),
    timezone: z.string().min(1).max(64).optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const userPreferenceIdSchema = z.object({ id: z.uuid() })

export const listUserPreferencesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type UserPreferenceAttributes = z.infer<typeof createUserPreferenceSchema>
export type UserPreferenceChanges = z.infer<typeof updateUserPreferenceSchema>

export interface UserPreference extends UserPreferenceAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface UserPreferenceIdInput {
  id: string
}

export interface UpdateUserPreferenceInput {
  id: string
  changes: UserPreferenceChanges
}

export interface ListUserPreferencesInput {
  limit: number
  offset: number
}

export interface UserPreferenceList {
  items: UserPreference[]
  limit: number
  offset: number
}
