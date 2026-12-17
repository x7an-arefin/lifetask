import { z } from 'zod'

export const createPublicNoteSchema = z.object({
  noteId: z.string().min(1).max(36),
  shareSlug: z.string().min(1).max(96),
  title: z.string().min(1).max(500),
  content: z.string().max(100000),
  isActive: z.boolean(),
  expiresAt: z.number().int().min(0).nullable().default(null),
  viewCount: z.number().int().min(0),
  publishedAt: z.number().int().min(0)
})

export const updatePublicNoteSchema = z
  .object({
    noteId: z.string().min(1).max(36).optional(),
    shareSlug: z.string().min(1).max(96).optional(),
    title: z.string().min(1).max(500).optional(),
    content: z.string().max(100000).optional(),
    isActive: z.boolean().optional(),
    expiresAt: z.number().int().min(0).nullable().optional(),
    viewCount: z.number().int().min(0).optional(),
    publishedAt: z.number().int().min(0).optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const publicNoteIdSchema = z.object({ id: z.uuid() })

export const listPublicNotesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type PublicNoteAttributes = z.infer<typeof createPublicNoteSchema>
export type PublicNoteChanges = z.infer<typeof updatePublicNoteSchema>

export interface PublicNote extends PublicNoteAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface PublicNoteIdInput {
  id: string
}

export interface UpdatePublicNoteInput {
  id: string
  changes: PublicNoteChanges
}

export interface ListPublicNotesInput {
  limit: number
  offset: number
}

export interface PublicNoteList {
  items: PublicNote[]
  limit: number
  offset: number
}

export const searchPublicNotesSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["publishedAt","viewCount","createdAt","updatedAt"]).default('publishedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  noteId: z.string().min(1).max(36).optional()
}).strict()

export type SearchPublicNotesInput = z.infer<typeof searchPublicNotesSchema>
export interface PublicNotesSearchResult {
  items: PublicNote[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
