import { z } from 'zod'
import { isoDatePattern, moodTimeframes } from '../../shared/lifetask.js'

export const habitIdParamSchema = z.object({ id: z.uuid() })

export const trackHabitBodySchema = z
  .object({
    logDate: z.string().regex(isoDatePattern),
    delta: z.number().int().min(-100).max(100).default(1),
    skip: z.boolean().default(false),
    note: z.string().max(500).optional(),
    source: z.string().max(32).default('manual')
  })
  .strict()

export const matrixQuerySchema = z
  .object({
    startDate: z.string().regex(isoDatePattern),
    endDate: z.string().regex(isoDatePattern),
    today: z.string().regex(isoDatePattern).optional()
  })
  .strict()
  .refine((value) => value.startDate <= value.endDate, { message: 'startDate must be on or before endDate' })

export const upsertWellbeingSchema = z
  .object({
    checkinDate: z.string().regex(isoDatePattern),
    moodScore: z.number().int().min(1).max(5).nullable().optional(),
    energyScore: z.number().int().min(1).max(5).nullable().optional(),
    stressScore: z.number().int().min(1).max(5).nullable().optional(),
    emotionsJson: z.string().max(10000).nullable().optional(),
    note: z.string().max(10000).nullable().optional(),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .strict()

export const wellbeingSummaryQuerySchema = z
  .object({
    timeframe: z.enum(moodTimeframes).default('last_7_days'),
    referenceDate: z.string().regex(isoDatePattern).optional()
  })
  .strict()

export type TrackHabitInput = {
  id: string
  logDate: string
  delta: number
  skip: boolean
  note?: string
  source: string
}
export type MatrixQuery = z.infer<typeof matrixQuerySchema>
export type UpsertWellbeingInput = z.infer<typeof upsertWellbeingSchema>
export type WellbeingSummaryQuery = z.infer<typeof wellbeingSummaryQuerySchema>

export interface TrackHabitOutput {
  habitId: string
  logId: string | null
  logDate: string
  weekKey: string
  count: number
  status: string | null
  currentStreak: number
  recordStreak: number
  message: string
}

export interface HabitMatrixGroup {
  groupId: string | null
  name: string
  color: string | null
  isCollapsed: boolean
  habits: Array<{
    id: string
    name: string
    updatedAt: number
    description: string
    timeNeededMinutes: number | null
    color: string
    period: string
    trackingMode: string
    targetCount: number
    polarity: string
    daysOfWeek: string
    scheduledTime: string | null
    currentStreak: number
    recordStreak: number
    isEncrypted: boolean
    logs: Array<{ id: string; logDate: string; weekKey: string; count: number; status: string }>
  }>
}

export interface HabitMatrixOutput {
  startDate: string
  endDate: string
  today: string
  pendingTodayCount: number
  groups: HabitMatrixGroup[]
  wellbeing: Array<{
    id: string
    checkinDate: string
    moodScore: number | null
    energyScore: number | null
    stressScore: number | null
    emotionsJson: string | null
  }>
}

export interface WellbeingCheckinOutput {
  id: string
  checkinDate: string
  moodScore: number | null
  energyScore: number | null
  stressScore: number | null
  emotionsJson: string | null
  note: string | null
  isEncrypted: boolean
  created: boolean
}

export interface MetricBenchmark {
  currentAverage: number | null
  previousAverage: number | null
  deltaPercent: number | null
  sampleCount: number
}

export interface WellbeingSummaryOutput {
  timeframe: (typeof moodTimeframes)[number]
  hidden: boolean
  currentStart: string | null
  currentEnd: string
  previousStart: string | null
  previousEnd: string | null
  mood: MetricBenchmark
  energy: MetricBenchmark
  stress: MetricBenchmark
  currentSeries: Array<{ date: string; mood: number | null; energy: number | null; stress: number | null }>
  previousSeries: Array<{ date: string; mood: number | null; energy: number | null; stress: number | null }>
  mostCommonEmotions: Array<{ slug: string; count: number }>
}
