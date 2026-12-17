import { z } from 'zod'

export const createNoteSchema = z.object({
  notebookId: z.string().max(36).nullable().default(null),
  title: z.string().min(1).max(1000),
  content: z.string().max(100000),
  tagsJson: z.string().max(2000).nullable().default(null),
  isPinned: z.boolean(),
  isTemplate: z.boolean(),
  isArchived: z.boolean(),
  calendarEventId: z.string().max(36).nullable().default(null),
  source: z.string().max(64).nullable().default(null),
  sourceId: z.string().max(255).nullable().default(null),
  wordCount: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateNoteSchema = z
  .object({
    notebookId: z.string().max(36).nullable().optional(),
    title: z.string().min(1).max(1000).optional(),
    content: z.string().max(100000).optional(),
    tagsJson: z.string().max(2000).nullable().optional(),
    isPinned: z.boolean().optional(),
    isTemplate: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    calendarEventId: z.string().max(36).nullable().optional(),
    source: z.string().max(64).nullable().optional(),
    sourceId: z.string().max(255).nullable().optional(),
    wordCount: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const noteIdSchema = z.object({ id: z.uuid() })

export const listNotesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type NoteAttributes = z.infer<typeof createNoteSchema>
export type NoteChanges = z.infer<typeof updateNoteSchema>

export interface Note extends NoteAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface NoteIdInput {
  id: string
}

export interface UpdateNoteInput {
  id: string
  changes: NoteChanges
}

export interface ListNotesInput {
  limit: number
  offset: number
}

export interface NoteList {
  items: Note[]
  limit: number
  offset: number
}

export const searchNotesSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["title","wordCount","createdAt","updatedAt"]).default('title'),
  order: z.enum(['asc', 'desc']).default('desc'),
  notebookId: z.string().min(1).max(36).optional(),
  source: z.string().min(1).max(64).optional()
}).strict()

export type SearchNotesInput = z.infer<typeof searchNotesSchema>
export interface NotesSearchResult {
  items: Note[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
