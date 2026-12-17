import { z } from 'zod'

export const createContactMemorySchema = z.object({
  contactId: z.string().min(1).max(36),
  memoryDate: z.string().min(1).max(32),
  kind: z.string().min(1).max(32),
  content: z.string().max(50000),
  isHappyMemory: z.boolean(),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateContactMemorySchema = z
  .object({
    contactId: z.string().min(1).max(36).optional(),
    memoryDate: z.string().min(1).max(32).optional(),
    kind: z.string().min(1).max(32).optional(),
    content: z.string().max(50000).optional(),
    isHappyMemory: z.boolean().optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const contactMemoryIdSchema = z.object({ id: z.uuid() })

export const listContactMemoriesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type ContactMemoryAttributes = z.infer<typeof createContactMemorySchema>
export type ContactMemoryChanges = z.infer<typeof updateContactMemorySchema>

export interface ContactMemory extends ContactMemoryAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface ContactMemoryIdInput {
  id: string
}

export interface UpdateContactMemoryInput {
  id: string
  changes: ContactMemoryChanges
}

export interface ListContactMemoriesInput {
  limit: number
  offset: number
}

export interface ContactMemoryList {
  items: ContactMemory[]
  limit: number
  offset: number
}

export const searchContactMemoriesSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["memoryDate","createdAt","updatedAt"]).default('memoryDate'),
  order: z.enum(['asc', 'desc']).default('desc'),
  contactId: z.string().min(1).max(36).optional(),
  kind: z.string().min(1).max(32).optional(),
  memoryDate: z.string().min(1).max(32).optional()
}).strict()

export type SearchContactMemoriesInput = z.infer<typeof searchContactMemoriesSchema>
export interface ContactMemoriesSearchResult {
  items: ContactMemory[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
