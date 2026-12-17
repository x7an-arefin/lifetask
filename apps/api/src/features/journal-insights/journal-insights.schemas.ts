import { z } from 'zod'
import { isoDatePattern } from '../../shared/lifetask.js'

export const journalStatsQuerySchema = z
  .object({
    referenceDate: z.string().regex(isoDatePattern).optional()
  })
  .strict()

export const todayEntryBodySchema = z
  .object({
    entryDate: z.string().regex(isoDatePattern).optional(),
    applyTemplate: z.boolean().default(true)
  })
  .strict()

export const memoriesQuerySchema = z
  .object({
    year: z.string().regex(/^\d{4}$/).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).default(0)
  })
  .strict()

export type JournalStatsQuery = z.infer<typeof journalStatsQuerySchema>
export type TodayEntryInput = z.infer<typeof todayEntryBodySchema>
export type MemoriesQuery = z.infer<typeof memoriesQuerySchema>

export interface JournalStatsOutput {
  totalEntries: number
  totalMemories: number
  currentStreak: number
  monthsJournaling: number
  months: Array<{ yearMonth: string; count: number }>
  memoryYears: Array<{ year: string; count: number }>
}

export interface TodayEntryOutput {
  created: boolean
  entry: {
    id: string
    entryDate: string
    yearMonth: string
    year: string
    title: string | null
    content: string
    isHappyMemory: boolean
    templateId: string | null
    isEncrypted: boolean
  }
  wellbeing: {
    moodScore: number | null
    energyScore: number | null
    stressScore: number | null
    emotionsJson: string | null
  } | null
}

export interface MemoriesOutput {
  total: number
  items: Array<{
    id: string
    entryDate: string
    year: string
    title: string | null
    excerpt: string
    moodScore: number | null
    isEncrypted: boolean
  }>
  limit: number
  offset: number
}
