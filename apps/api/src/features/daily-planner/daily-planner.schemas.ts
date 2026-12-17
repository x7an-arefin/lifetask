import { z } from 'zod'
import { isoDatePattern } from '../../shared/lifetask.js'

export const dayQuerySchema = z
  .object({
    date: z.string().regex(isoDatePattern).optional(),
    nowMinutes: z.coerce.number().int().min(0).max(1439).optional()
  })
  .strict()

export const promoteQuickNoteSchema = z
  .object({
    target: z.enum(['note', 'journal']),
    title: z.string().max(500).optional(),
    notebookId: z.uuid().optional(),
    entryDate: z.string().regex(isoDatePattern).optional(),
    clearAfter: z.boolean().default(false)
  })
  .strict()

export const eventIdParamSchema = z.object({ id: z.uuid() })

export const spawnMeetingNoteSchema = z
  .object({
    templateId: z.uuid().optional(),
    notebookId: z.uuid().optional(),
    title: z.string().max(500).optional()
  })
  .strict()

export type DayQuery = z.infer<typeof dayQuerySchema>
export type PromoteQuickNoteInput = z.infer<typeof promoteQuickNoteSchema>
export type SpawnMeetingNoteInput = { id: string; templateId?: string; notebookId?: string; title?: string }

export interface DayEventItem {
  id: string
  connectionId: string
  title: string
  startAt: number
  endAt: number
  isAllDay: boolean
  videoProvider: string | null
  videoJoinUrl: string | null
  meetingNoteId: string | null
  isEncrypted: boolean
}

export interface DayTimeBlockItem {
  id: string
  itemType: string
  itemId: string | null
  title: string | null
  startMinute: number
  durationMinutes: number
  color: string
  status: string
  isEncrypted: boolean
}

export interface NextHabitItem {
  id: string
  name: string
  color: string
  period: string
  trackingMode: string
  targetCount: number
  loggedCount: number
  scheduledTime: string | null
  timeNeededMinutes: number | null
  isOverdueWindow: boolean
  isEncrypted: boolean
}

export interface DayPlanOutput {
  date: string
  dayOfWeek: string
  events: DayEventItem[]
  timeBlocks: DayTimeBlockItem[]
  nextHabit: NextHabitItem | null
  pendingHabitsCount: number
}

export interface PromoteQuickNoteOutput {
  target: 'note' | 'journal'
  createdId: string
  quickNoteId: string
  cleared: boolean
}

export interface SpawnMeetingNoteOutput {
  eventId: string
  noteId: string
  title: string
}
