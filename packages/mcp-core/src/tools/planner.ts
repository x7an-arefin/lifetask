import { z } from 'zod'
import { defineTool, type LifetaskToolDefinition } from '../types.js'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const getDailyPlanTool = defineTool({
  name: 'get_daily_plan',
  title: 'Get daily calendar & Next Habit',
  description:
    'Fetch the unified daily timeline for a date: external calendar events (with video join URLs), scheduled time blocks, and the smart NEXT HABIT card (GET /daily-planner/day).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    date: isoDate.optional().describe('Target date YYYY-MM-DD (defaults to today).'),
    nowMinutes: z.number().int().min(0).max(1439).optional().describe('Current minute-of-day (0-1439) for overdue habit window calculation.')
  }),
  execute: (client, input, signal) => client.get('/daily-planner/day', input, signal)
})

export const searchTimeBlocksTool = defineTool({
  name: 'search_time_blocks',
  title: 'Search time blocks',
  description: 'Search scheduled calendar time blocks by date, itemType, itemId, or status (GET /time-blocks/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    q: z.string().trim().max(200).default(''),
    blockDate: isoDate.optional().describe('Filter by YYYY-MM-DD date.'),
    itemType: z.enum(['task', 'habit', 'custom']).optional(),
    itemId: z.uuid().optional(),
    status: z.enum(['scheduled', 'completed', 'skipped']).optional(),
    sort: z.enum(['blockDate', 'startMinute', 'durationMinutes', 'createdAt']).default('startMinute'),
    order: z.enum(['asc', 'desc']).default('asc'),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/time-blocks/search', input, signal)
})

export const upsertTimeBlockTool = defineTool({
  name: 'upsert_time_block',
  title: 'Schedule or update time block',
  description:
    'Create a new time block on the daily calendar (omit id) or update an existing time block (provide id). startMinute is minutes from midnight (e.g., 540 = 9:00 AM, 840 = 2:00 PM).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    id: z.uuid().optional().describe('Existing TimeBlock UUID when updating; omit to create.'),
    itemType: z.enum(['task', 'habit', 'custom']).default('task'),
    itemId: z.uuid().nullable().optional().describe('Linked Task or Habit UUID when itemType is task/habit.'),
    title: z.string().max(500).nullable().optional().describe('Display label for the block.'),
    blockDate: isoDate.optional().describe('Date YYYY-MM-DD (required when creating).'),
    startMinute: z.number().int().min(0).max(1439).optional().describe('Minutes past midnight (0-1439, required when creating).'),
    durationMinutes: z.number().int().min(5).max(1440).optional().describe('Block length in minutes (defaults to 60 on create).'),
    color: z.string().min(1).max(32).optional(),
    status: z.enum(['scheduled', 'completed', 'skipped']).optional()
  }),
  execute: (client, input, signal) => {
    if (input.id !== undefined) {
      const { id, ...changes } = input
      if (Object.values(changes).every((v) => v === undefined)) throw new Error('At least one field to update must be provided.')
      return client.patch(`/time-blocks/${id}`, changes, signal)
    }
    if (!input.blockDate || input.startMinute === undefined) {
      throw new Error('blockDate and startMinute are required when creating a time block.')
    }
    return client.post(
      '/time-blocks',
      {
        itemType: input.itemType,
        itemId: input.itemId ?? null,
        title: input.title ?? null,
        blockDate: input.blockDate,
        startMinute: input.startMinute,
        durationMinutes: input.durationMinutes ?? 60,
        color: input.color ?? 'blue',
        status: input.status ?? 'scheduled',
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
  }
})

export const deleteTimeBlockTool = defineTool({
  name: 'delete_time_block',
  title: 'Delete time block',
  description: 'Remove a scheduled time block by UUID (DELETE /time-blocks/{id}). Confirm with the user first.',
  scope: 'lifetask:admin',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({ id: z.uuid().describe('TimeBlock UUID to delete.') }),
  execute: (client, input, signal) => client.delete(`/time-blocks/${input.id}`, signal)
})

export const searchCalendarEventsTool = defineTool({
  name: 'search_calendar_events',
  title: 'Search calendar events',
  description: 'Search synced external calendar events (Google, Outlook, CalDAV, ICS) by date or text (GET /calendar-events/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    q: z.string().trim().max(200).default(''),
    eventDate: isoDate.optional().describe('Filter by event date (YYYY-MM-DD).'),
    connectionId: z.uuid().optional(),
    videoProvider: z.string().max(32).optional(),
    sort: z.enum(['startAt', 'endAt', 'eventDate', 'createdAt']).default('startAt'),
    order: z.enum(['asc', 'desc']).default('asc'),
    limit: z.number().int().min(1).max(100).default(25),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/calendar-events/search', input, signal)
})

export const createMeetingNoteTool = defineTool({
  name: 'create_meeting_note',
  title: 'Create meeting note from event',
  description: 'Spawn and link an encrypted Note for a calendar event, optionally applying a Note Template (POST /daily-planner/events/{id}/meeting-note).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    eventId: z.uuid().describe('Calendar event UUID.'),
    templateId: z.uuid().optional().describe('Optional Note Template UUID.'),
    notebookId: z.uuid().optional().describe('Optional target Notebook UUID.'),
    title: z.string().max(500).optional().describe('Optional custom note title.')
  }),
  execute: (client, input, signal) => {
    const { eventId, ...body } = input
    return client.post(`/daily-planner/events/${eventId}/meeting-note`, body, signal)
  }
})

export const getQuickNoteTool = defineTool({
  name: 'get_quick_note',
  title: 'Get Quick Note scratchpad',
  description: 'Read the active persistent Quick Note scratchpad (GET /quick-notes).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({}),
  execute: async (client, _input, signal) => {
    const res = await client.get<{ items?: unknown[] }>('/quick-notes', { limit: 1, offset: 0 }, signal)
    return res.items?.[0] ?? null
  }
})

export const saveQuickNoteTool = defineTool({
  name: 'save_quick_note',
  title: 'Save or append Quick Note',
  description: 'Update the active Quick Note scratchpad (or create one if missing), supporting replace or append mode.',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    content: z.string().max(100000).describe('Markdown scratchpad text.'),
    mode: z.enum(['replace', 'append']).default('append').describe('"append" preserves existing notes; "replace" overwrites content.')
  }),
  execute: async (client, input, signal) => {
    const existing = await client.get<{ items?: Array<{ id: string; content: string; revision: number }> }>(
      '/quick-notes',
      { limit: 1, offset: 0 },
      signal
    )
    const current = existing.items?.[0]
    if (!current) {
      return client.post(
        '/quick-notes',
        {
          content: input.content,
          lastPromotedTarget: null,
          lastPromotedId: null,
          lastPromotedAt: null,
          revision: 1,
          isEncrypted: false,
          encryptionNonce: null
        },
        signal
      )
    }
    const nextContent =
      input.mode === 'append' && current.content.trim() !== '' ? `${current.content.trimEnd()}\n${input.content}` : input.content
    return client.patch(
      `/quick-notes/${current.id}`,
      {
        content: nextContent,
        revision: (current.revision ?? 1) + 1
      },
      signal
    )
  }
})

export const promoteQuickNoteTool = defineTool({
  name: 'promote_quick_note',
  title: 'Promote Quick Note',
  description: 'Promote the active Quick Note scratchpad into a permanent Note or Journal entry (POST /daily-planner/quick-note/promote).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    target: z.enum(['note', 'journal']).describe('Destination module.'),
    title: z.string().max(500).optional(),
    notebookId: z.uuid().optional().describe('Target Notebook UUID when target="note".'),
    entryDate: isoDate.optional().describe('Target entry date YYYY-MM-DD when target="journal".'),
    clearAfter: z.boolean().default(false).describe('Whether to clear the Quick Note scratchpad after promoting.')
  }),
  execute: (client, input, signal) => client.post('/daily-planner/quick-note/promote', input, signal)
})

export const plannerTools: readonly LifetaskToolDefinition[] = [
  getDailyPlanTool,
  searchTimeBlocksTool,
  upsertTimeBlockTool,
  deleteTimeBlockTool,
  searchCalendarEventsTool,
  createMeetingNoteTool,
  getQuickNoteTool,
  saveQuickNoteTool,
  promoteQuickNoteTool
]
