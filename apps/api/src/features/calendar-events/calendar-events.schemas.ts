import { z } from 'zod'

export const createCalendarEventSchema = z.object({
  connectionId: z.string().min(1).max(36),
  externalUid: z.string().min(1).max(255),
  title: z.string().min(1).max(1000),
  description: z.string().max(10000).nullable().default(null),
  location: z.string().max(500).nullable().default(null),
  eventDate: z.string().min(1).max(32),
  startAt: z.number().int().min(0),
  endAt: z.number().int().min(0),
  isAllDay: z.boolean(),
  videoProvider: z.string().max(32).nullable().default(null),
  videoJoinUrl: z.string().max(1000).nullable().default(null),
  meetingNoteId: z.string().max(36).nullable().default(null),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateCalendarEventSchema = z
  .object({
    connectionId: z.string().min(1).max(36).optional(),
    externalUid: z.string().min(1).max(255).optional(),
    title: z.string().min(1).max(1000).optional(),
    description: z.string().max(10000).nullable().optional(),
    location: z.string().max(500).nullable().optional(),
    eventDate: z.string().min(1).max(32).optional(),
    startAt: z.number().int().min(0).optional(),
    endAt: z.number().int().min(0).optional(),
    isAllDay: z.boolean().optional(),
    videoProvider: z.string().max(32).nullable().optional(),
    videoJoinUrl: z.string().max(1000).nullable().optional(),
    meetingNoteId: z.string().max(36).nullable().optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const calendarEventIdSchema = z.object({ id: z.uuid() })

export const listCalendarEventsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type CalendarEventAttributes = z.infer<typeof createCalendarEventSchema>
export type CalendarEventChanges = z.infer<typeof updateCalendarEventSchema>

export interface CalendarEvent extends CalendarEventAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface CalendarEventIdInput {
  id: string
}

export interface UpdateCalendarEventInput {
  id: string
  changes: CalendarEventChanges
}

export interface ListCalendarEventsInput {
  limit: number
  offset: number
}

export interface CalendarEventList {
  items: CalendarEvent[]
  limit: number
  offset: number
}

export const searchCalendarEventsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["startAt","endAt","eventDate","createdAt"]).default('startAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  connectionId: z.string().min(1).max(36).optional(),
  eventDate: z.string().min(1).max(32).optional(),
  videoProvider: z.string().min(1).max(32).optional()
}).strict()

export type SearchCalendarEventsInput = z.infer<typeof searchCalendarEventsSchema>
export interface CalendarEventsSearchResult {
  items: CalendarEvent[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
