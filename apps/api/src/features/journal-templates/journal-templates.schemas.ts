import { z } from 'zod'

export const createJournalTemplateSchema = z.object({
  name: z.string().min(1).max(255),
  content: z.string().max(50000),
  isDefault: z.boolean(),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateJournalTemplateSchema = z
  .object({
    name: z.string().min(1).max(255).optional(),
    content: z.string().max(50000).optional(),
    isDefault: z.boolean().optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const journalTemplateIdSchema = z.object({ id: z.uuid() })

export const listJournalTemplatesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type JournalTemplateAttributes = z.infer<typeof createJournalTemplateSchema>
export type JournalTemplateChanges = z.infer<typeof updateJournalTemplateSchema>

export interface JournalTemplate extends JournalTemplateAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface JournalTemplateIdInput {
  id: string
}

export interface UpdateJournalTemplateInput {
  id: string
  changes: JournalTemplateChanges
}

export interface ListJournalTemplatesInput {
  limit: number
  offset: number
}

export interface JournalTemplateList {
  items: JournalTemplate[]
  limit: number
  offset: number
}

export const searchJournalTemplatesSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["name","createdAt","updatedAt"]).default('name'),
  order: z.enum(['asc', 'desc']).default('desc'),
  name: z.string().min(1).max(255).optional()
}).strict()

export type SearchJournalTemplatesInput = z.infer<typeof searchJournalTemplatesSchema>
export interface JournalTemplatesSearchResult {
  items: JournalTemplate[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
