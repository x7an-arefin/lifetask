import { z } from 'zod'

export const createEmotionPresetSchema = z.object({
  slug: z.string().min(1).max(64).refine((value) => !z.uuid().safeParse(value).success && value !== 'search', 'This lookup value is reserved'),
  name: z.string().min(1).max(64),
  category: z.string().min(1).max(32),
  valence: z.string().min(1).max(32),
  intensity: z.number().int().min(1).max(3),
  emoji: z.string().max(32).nullable().default(null),
  sortOrder: z.number().int().min(1).max(200)
})

export const updateEmotionPresetSchema = z
  .object({
    slug: z.string().min(1).max(64).refine((value) => !z.uuid().safeParse(value).success && value !== 'search', 'This lookup value is reserved').optional(),
    name: z.string().min(1).max(64).optional(),
    category: z.string().min(1).max(32).optional(),
    valence: z.string().min(1).max(32).optional(),
    intensity: z.number().int().min(1).max(3).optional(),
    emoji: z.string().max(32).nullable().optional(),
    sortOrder: z.number().int().min(1).max(200).optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const emotionPresetIdSchema = z.object({ id: z.uuid() })
export const emotionPresetLookupSchema = z.object({ id: z.string().min(1).max(64) })

export const listEmotionPresetsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type EmotionPresetAttributes = z.infer<typeof createEmotionPresetSchema>
export type EmotionPresetChanges = z.infer<typeof updateEmotionPresetSchema>

export interface EmotionPreset extends EmotionPresetAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface EmotionPresetIdInput {
  id: string
}

export interface UpdateEmotionPresetInput {
  id: string
  changes: EmotionPresetChanges
}

export interface ListEmotionPresetsInput {
  limit: number
  offset: number
}

export interface EmotionPresetList {
  items: EmotionPreset[]
  limit: number
  offset: number
}

export const searchEmotionPresetsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["sortOrder","name","intensity"]).default('sortOrder'),
  order: z.enum(['asc', 'desc']).default('desc'),
  category: z.string().min(1).max(32).optional(),
  valence: z.string().min(1).max(32).optional()
}).strict()

export type SearchEmotionPresetsInput = z.infer<typeof searchEmotionPresetsSchema>
export interface EmotionPresetsSearchResult {
  items: EmotionPreset[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
