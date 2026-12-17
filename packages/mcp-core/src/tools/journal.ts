import { z } from 'zod'
import { countWords, defineTool, todayIsoDate, type LifetaskToolDefinition } from '../types.js'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD')

export const openTodayJournalTool = defineTool({
  name: 'open_today_journal',
  title: 'Open or create today journal entry',
  description:
    'Get today’s journal entry (or create it, optionally applying an active journal template) plus today’s wellbeing summary (POST /journal-insights/entries/today).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    entryDate: isoDate.optional().describe('Optional YYYY-MM-DD date override (defaults to today).'),
    applyTemplate: z.boolean().default(true).describe('Whether to apply the default journal template if creating a new entry.')
  }),
  execute: (client, input, signal) =>
    client.post(
      '/journal-insights/entries/today',
      {
        ...(input.entryDate ? { entryDate: input.entryDate } : {}),
        applyTemplate: input.applyTemplate
      },
      signal
    )
})

export const getJournalStatsTool = defineTool({
  name: 'get_journal_stats',
  title: 'Get journal statistics',
  description: 'Fetch journaling streak, total entries, total happy memories, monthly distribution, and memory years (GET /journal-insights/stats).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    referenceDate: isoDate.optional().describe('Optional YYYY-MM-DD reference date for streak calculation.')
  }),
  execute: (client, input, signal) =>
    client.get('/journal-insights/stats', input.referenceDate ? { referenceDate: input.referenceDate } : undefined, signal)
})

export const listHappyMemoriesTool = defineTool({
  name: 'list_happy_memories',
  title: 'List happy memories',
  description: 'List journal entries marked as happy memories, optionally filtered by year (GET /journal-insights/memories).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    year: z.string().regex(/^\d{4}$/).optional().describe('Optional 4-digit year filter (YYYY).'),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) =>
    client.get(
      '/journal-insights/memories',
      {
        year: input.year,
        limit: input.limit,
        offset: input.offset
      },
      signal
    )
})

export const searchJournalEntriesTool = defineTool({
  name: 'search_journal_entries',
  title: 'Search journal entries',
  description: 'Search journal entries by text query, exact date, YYYY-MM month, YYYY year, or source (GET /journal-entries/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    q: z.string().trim().max(200).default('').describe('Text search query matching journal title or content.'),
    entryDate: z.string().min(1).max(32).optional().describe('Exact YYYY-MM-DD date filter.'),
    yearMonth: z.string().min(1).max(32).optional().describe('Month filter (YYYY-MM).'),
    year: z.string().min(1).max(32).optional().describe('Year filter (YYYY).'),
    source: z.string().min(1).max(64).optional().describe('Optional entry source filter.'),
    sort: z.enum(['entryDate', 'wordCount', 'createdAt', 'updatedAt']).default('entryDate'),
    order: z.enum(['asc', 'desc']).default('desc'),
    limit: z.number().int().min(1).max(100).default(20),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) =>
    client.get(
      '/journal-entries/search',
      {
        q: input.q,
        entryDate: input.entryDate,
        yearMonth: input.yearMonth,
        year: input.year,
        source: input.source,
        sort: input.sort,
        order: input.order,
        limit: input.limit,
        offset: input.offset
      },
      signal
    )
})

export const createJournalEntryTool = defineTool({
  name: 'create_journal_entry',
  title: 'Create journal entry',
  description: 'Create a journal entry for a given date (defaults to today) with optional happy memory highlight (POST /journal-entries).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    entryDate: isoDate.optional().describe('Entry date in YYYY-MM-DD (defaults to today).'),
    title: z.string().max(500).nullable().optional(),
    content: z.string().max(100000).describe('Markdown journal entry content.'),
    isHappyMemory: z.boolean().default(false),
    happyMemoryExcerpt: z.string().max(1000).nullable().optional(),
    templateId: z.string().uuid().nullable().optional(),
    source: z.string().max(64).default('mcp')
  }),
  execute: (client, input, signal) => {
    const entryDate = input.entryDate ?? todayIsoDate()
    return client.post(
      '/journal-entries',
      {
        entryDate,
        yearMonth: entryDate.slice(0, 7),
        year: entryDate.slice(0, 4),
        title: input.title ?? null,
        content: input.content,
        isHappyMemory: input.isHappyMemory,
        happyMemoryExcerpt: input.happyMemoryExcerpt ?? null,
        templateId: input.templateId ?? null,
        source: input.source,
        sourceId: null,
        wordCount: countWords(input.content),
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
  }
})

export const updateJournalEntryTool = defineTool({
  name: 'update_journal_entry',
  title: 'Update journal entry',
  description: 'Partially update an existing journal entry by UUID (PATCH /journal-entries/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.string().uuid().describe('Journal entry UUID.'),
    entryDate: isoDate.optional(),
    title: z.string().max(500).nullable().optional(),
    content: z.string().max(100000).optional(),
    isHappyMemory: z.boolean().optional(),
    happyMemoryExcerpt: z.string().max(1000).nullable().optional()
  }),
  execute: (client, input, signal) => {
    const changes: Record<string, unknown> = {}
    if (input.entryDate !== undefined) {
      changes.entryDate = input.entryDate
      changes.yearMonth = input.entryDate.slice(0, 7)
      changes.year = input.entryDate.slice(0, 4)
    }
    if (input.title !== undefined) changes.title = input.title
    if (input.content !== undefined) {
      changes.content = input.content
      changes.wordCount = countWords(input.content)
    }
    if (input.isHappyMemory !== undefined) changes.isHappyMemory = input.isHappyMemory
    if (input.happyMemoryExcerpt !== undefined) changes.happyMemoryExcerpt = input.happyMemoryExcerpt
    if (Object.keys(changes).length === 0) {
      throw new Error('At least one field must be provided to update a journal entry.')
    }
    return client.patch(`/journal-entries/${input.id}`, changes, signal)
  }
})

export const deleteJournalEntryTool = defineTool({
  name: 'delete_journal_entry',
  title: 'Delete journal entry',
  description: 'Permanently delete a journal entry by UUID (DELETE /journal-entries/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.string().uuid().describe('Journal entry UUID.')
  }),
  execute: (client, input, signal) => client.delete(`/journal-entries/${input.id}`, signal)
})

export const journalTools: readonly LifetaskToolDefinition[] = [
  openTodayJournalTool,
  getJournalStatsTool,
  listHappyMemoriesTool,
  searchJournalEntriesTool,
  createJournalEntryTool,
  updateJournalEntryTool,
  deleteJournalEntryTool
]
