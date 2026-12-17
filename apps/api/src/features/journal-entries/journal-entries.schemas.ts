import { z } from 'zod'

export const createJournalEntrySchema = z.object({
  entryDate: z.string().min(1).max(32),
  yearMonth: z.string().min(1).max(32),
  year: z.string().min(1).max(32),
  title: z.string().max(500).nullable().default(null),
  content: z.string().max(100000),
  isHappyMemory: z.boolean(),
  happyMemoryExcerpt: z.string().max(1000).nullable().default(null),
  templateId: z.string().max(36).nullable().default(null),
  source: z.string().max(64).nullable().default(null),
  sourceId: z.string().max(255).nullable().default(null),
  wordCount: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateJournalEntrySchema = z
  .object({
    entryDate: z.string().min(1).max(32).optional(),
    yearMonth: z.string().min(1).max(32).optional(),
    year: z.string().min(1).max(32).optional(),
    title: z.string().max(500).nullable().optional(),
    content: z.string().max(100000).optional(),
    isHappyMemory: z.boolean().optional(),
    happyMemoryExcerpt: z.string().max(1000).nullable().optional(),
    templateId: z.string().max(36).nullable().optional(),
    source: z.string().max(64).nullable().optional(),
    sourceId: z.string().max(255).nullable().optional(),
    wordCount: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const journalEntryIdSchema = z.object({ id: z.uuid() })

export const listJournalEntriesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type JournalEntryAttributes = z.infer<typeof createJournalEntrySchema>
export type JournalEntryChanges = z.infer<typeof updateJournalEntrySchema>

export interface JournalEntry extends JournalEntryAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface JournalEntryIdInput {
  id: string
}

export interface UpdateJournalEntryInput {
  id: string
  changes: JournalEntryChanges
}

export interface ListJournalEntriesInput {
  limit: number
  offset: number
}

export interface JournalEntryList {
  items: JournalEntry[]
  limit: number
  offset: number
}

export const searchJournalEntriesSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["entryDate","wordCount","createdAt","updatedAt"]).default('entryDate'),
  order: z.enum(['asc', 'desc']).default('desc'),
  entryDate: z.string().min(1).max(32).optional(),
  yearMonth: z.string().min(1).max(32).optional(),
  year: z.string().min(1).max(32).optional(),
  source: z.string().min(1).max(64).optional()
}).strict()

export type SearchJournalEntriesInput = z.infer<typeof searchJournalEntriesSchema>
export interface JournalEntriesSearchResult {
  items: JournalEntry[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
