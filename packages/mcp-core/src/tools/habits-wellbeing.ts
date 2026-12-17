import { z } from 'zod'
import { defineTool, type LifetaskToolDefinition } from '../types.js'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const getHabitMatrixTool = defineTool({
  name: 'get_habit_matrix',
  title: 'Get Habit Matrix & daily mood',
  description:
    'Fetch grouped habits, completion logs, pendingTodayCount, streaks, and daily well-being snapshots across a date window (GET /habit-analytics/matrix).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    startDate: isoDate.describe('Window start date (YYYY-MM-DD).'),
    endDate: isoDate.describe('Window end date (YYYY-MM-DD).'),
    today: isoDate.optional().describe('Optional YYYY-MM-DD override for today.')
  }),
  execute: (client, input, signal) => client.get('/habit-analytics/matrix', input, signal)
})

export const trackHabitTool = defineTool({
  name: 'track_habit',
  title: 'Track, undo, or skip habit',
  description:
    'Log completion (+1), increment/decrement a many-times habit (delta), undo (delta=-1), or skip a habit on a date and recalculate current & record streaks (POST /habit-analytics/habits/{id}/track).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    habitId: z.uuid().describe('Habit UUID.'),
    logDate: isoDate.describe('Date to log (YYYY-MM-DD).'),
    delta: z.number().int().min(-100).max(100).default(1).describe('Counter change (+1 to log, -1 to decrement/undo).'),
    skip: z.boolean().default(false).describe('Set true to skip today without breaking streak.'),
    note: z.string().max(500).optional().describe('Optional log note.'),
    source: z.string().max(32).default('mcp')
  }),
  execute: (client, input, signal) => {
    const { habitId, ...body } = input
    return client.post(`/habit-analytics/habits/${habitId}/track`, body, signal)
  }
})

export const listHabitsTool = defineTool({
  name: 'list_habits',
  title: 'List habits',
  description: 'Search and filter habits by group, period, tracking mode, polarity, or color (GET /habits/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    q: z.string().trim().max(200).default(''),
    groupId: z.uuid().optional(),
    period: z.enum(['day', 'week']).optional(),
    trackingMode: z.enum(['once', 'many_times']).optional(),
    polarity: z.enum(['positive', 'bad']).optional(),
    color: z.string().max(32).optional(),
    sort: z.enum(['sortOrder', 'currentStreak', 'recordStreak', 'createdAt', 'updatedAt']).default('sortOrder'),
    order: z.enum(['asc', 'desc']).default('asc'),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/habits/search', input, signal)
})

export const createHabitTool = defineTool({
  name: 'create_habit',
  title: 'Create habit',
  description: 'Create a daily, weekly, once, many-times, or bad habit with optional calendar schedule (POST /habits).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    name: z.string().min(1).max(500).describe('Habit name.'),
    groupId: z.uuid().nullable().default(null).describe('Optional HabitGroup UUID.'),
    description: z.string().max(10000).nullable().default(null),
    color: z.string().min(1).max(32).default('blue'),
    period: z.enum(['day', 'week']).default('day'),
    trackingMode: z.enum(['once', 'many_times']).default('once'),
    targetCount: z.number().int().min(1).max(1000).default(1),
    polarity: z.enum(['positive', 'bad']).default('positive'),
    daysOfWeek: z.string().min(1).max(64).default('mon,tue,wed,thu,fri,sat,sun').describe('Comma-separated weekday keys (mon..sun).'),
    scheduledTime: z.string().max(32).nullable().default(null).describe('Optional HH:MM schedule time to project onto Daily Calendar.'),
    timeNeededMinutes: z.number().int().min(1).max(480).nullable().default(null),
    reminderTimesJson: z.string().max(500).nullable().default(null),
    sortOrder: z.number().int().min(0).default(0),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).nullable().default(null)
  }),
  execute: (client, input, signal) => client.post('/habits', { ...input, currentStreak: 0, recordStreak: 0, isArchived: false }, signal)
})

export const updateHabitTool = defineTool({
  name: 'update_habit',
  title: 'Update habit',
  description: 'Partially update a habit by UUID (PATCH /habits/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.uuid().describe('Habit UUID.'),
    groupId: z.uuid().nullable().optional(),
    name: z.string().min(1).max(500).optional(),
    description: z.string().max(10000).nullable().optional(),
    color: z.string().min(1).max(32).optional(),
    period: z.enum(['day', 'week']).optional(),
    trackingMode: z.enum(['once', 'many_times']).optional(),
    targetCount: z.number().int().min(1).max(1000).optional(),
    polarity: z.enum(['positive', 'bad']).optional(),
    daysOfWeek: z.string().min(1).max(64).optional(),
    scheduledTime: z.string().max(32).nullable().optional(),
    timeNeededMinutes: z.number().int().min(1).max(480).nullable().optional(),
    isArchived: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional()
  }),
  execute: (client, input, signal) => {
    const { id, ...changes } = input
    if (Object.values(changes).every((v) => v === undefined)) throw new Error('At least one field to update must be provided.')
    return client.patch(`/habits/${id}`, changes, signal)
  }
})

export const deleteHabitTool = defineTool({
  name: 'delete_habit',
  title: 'Delete habit',
  description: 'Permanently delete a habit by UUID (DELETE /habits/{id}). Confirm with the user first.',
  scope: 'lifetask:admin',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({ id: z.uuid().describe('Habit UUID to delete.') }),
  execute: (client, input, signal) => client.delete(`/habits/${input.id}`, signal)
})

export const listHabitGroupsTool = defineTool({
  name: 'list_habit_groups',
  title: 'List habit groups',
  description: 'List or search habit routine groups (GET /habit-groups/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    q: z.string().trim().max(200).default(''),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/habit-groups/search', { ...input, sort: 'sortOrder', order: 'asc' }, signal)
})

export const upsertHabitGroupTool = defineTool({
  name: 'upsert_habit_group',
  title: 'Create or update habit group',
  description: 'Create a habit routine group (omit id) or update an existing one (provide id).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.uuid().optional().describe('Existing HabitGroup UUID when updating; omit to create.'),
    name: z.string().min(1).max(255).optional().describe('Group name (required when creating).'),
    color: z.string().max(32).nullable().optional(),
    isCollapsed: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional()
  }),
  execute: (client, input, signal) => {
    if (input.id !== undefined) {
      const { id, ...changes } = input
      if (Object.values(changes).every((v) => v === undefined)) throw new Error('At least one field to update must be provided.')
      return client.patch(`/habit-groups/${id}`, changes, signal)
    }
    if (!input.name) throw new Error('name is required when creating a habit group.')
    return client.post(
      '/habit-groups',
      {
        name: input.name,
        color: input.color ?? null,
        isCollapsed: input.isCollapsed ?? false,
        sortOrder: input.sortOrder ?? 0,
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
  }
})

export const upsertWellbeingCheckinTool = defineTool({
  name: 'upsert_wellbeing_checkin',
  title: 'Log daily mood, energy, stress & emotions',
  description:
    'Create or update the single unified daily Mood (1-5), Energy (1-5), Overwhelm/Stress (1-5), and Emotions snapshot shared between Habits and Journal (POST /habit-analytics/wellbeing/upsert).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    checkinDate: isoDate.describe('Date YYYY-MM-DD.'),
    moodScore: z.number().int().min(1).max(5).nullable().optional().describe('Mood rating 1-5.'),
    energyScore: z.number().int().min(1).max(5).nullable().optional().describe('Energy rating 1-5.'),
    stressScore: z.number().int().min(1).max(5).nullable().optional().describe('Overwhelm/stress rating 1-5.'),
    emotions: z.array(z.string().min(1).max(64)).max(30).optional().describe('Emotion slugs (e.g., ["calm", "grateful", "focused"]).'),
    note: z.string().max(10000).nullable().optional()
  }),
  execute: (client, input, signal) => {
    const { emotions, ...rest } = input
    return client.post(
      '/habit-analytics/wellbeing/upsert',
      {
        ...rest,
        ...(emotions !== undefined ? { emotionsJson: JSON.stringify(emotions) } : {}),
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
  }
})

export const getWellbeingAnalyticsTool = defineTool({
  name: 'get_wellbeing_analytics',
  title: 'Get Mood, Energy & Stress analytics',
  description:
    'Compute comparative Mood, Energy, Stress averages, delta percentages vs previous period, time series, and Most Common Emotions across 11 timeframes (GET /habit-analytics/wellbeing/summary).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    timeframe: z
      .enum([
        'last_7_days',
        'last_30_days',
        'last_90_days',
        'last_365_days',
        'this_week',
        'last_week',
        'this_month',
        'last_month',
        'this_year',
        'last_year',
        'all_time',
        'none'
      ])
      .default('last_7_days'),
    referenceDate: isoDate.optional()
  }),
  execute: (client, input, signal) => client.get('/habit-analytics/wellbeing/summary', input, signal)
})

export const listEmotionPresetsTool = defineTool({
  name: 'list_emotion_presets',
  title: 'List emotion presets',
  description: 'Search built-in emotion and feeling presets (GET /emotion-presets/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    q: z.string().trim().max(200).default(''),
    category: z.string().max(32).optional(),
    valence: z.enum(['positive', 'neutral', 'negative']).optional(),
    limit: z.number().int().min(1).max(100).default(72),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) => client.get('/emotion-presets/search', { ...input, sort: 'sortOrder', order: 'asc' }, signal)
})

export const habitsWellbeingTools: readonly LifetaskToolDefinition[] = [
  getHabitMatrixTool,
  trackHabitTool,
  listHabitsTool,
  createHabitTool,
  updateHabitTool,
  deleteHabitTool,
  listHabitGroupsTool,
  upsertHabitGroupTool,
  upsertWellbeingCheckinTool,
  getWellbeingAnalyticsTool,
  listEmotionPresetsTool
]
