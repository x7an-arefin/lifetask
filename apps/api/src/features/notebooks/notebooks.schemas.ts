import { z } from 'zod'

export const createNotebookSchema = z.object({
  name: z.string().min(1).max(255),
  icon: z.string().max(64).nullable().default(null),
  color: z.string().max(32).nullable().default(null),
  sortBy: z.string().min(1).max(32),
  sortOrderDir: z.string().min(1).max(32),
  isPinLocked: z.boolean(),
  pinHash: z.string().max(128).nullable().default(null),
  sortOrder: z.number().int().min(0),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateNotebookSchema = z
  .object({
    name: z.string().min(1).max(255).optional(),
    icon: z.string().max(64).nullable().optional(),
    color: z.string().max(32).nullable().optional(),
    sortBy: z.string().min(1).max(32).optional(),
    sortOrderDir: z.string().min(1).max(32).optional(),
    isPinLocked: z.boolean().optional(),
    pinHash: z.string().max(128).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const notebookIdSchema = z.object({ id: z.uuid() })

export const listNotebooksSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type NotebookAttributes = z.infer<typeof createNotebookSchema>
export type NotebookChanges = z.infer<typeof updateNotebookSchema>

export interface Notebook extends NotebookAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface NotebookIdInput {
  id: string
}

export interface UpdateNotebookInput {
  id: string
  changes: NotebookChanges
}

export interface ListNotebooksInput {
  limit: number
  offset: number
}

export interface NotebookList {
  items: Notebook[]
  limit: number
  offset: number
}

export const searchNotebooksSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["sortOrder","name","createdAt","updatedAt"]).default('sortOrder'),
  order: z.enum(['asc', 'desc']).default('desc'),
  color: z.string().min(1).max(32).optional(),
  sortBy: z.string().min(1).max(32).optional()
}).strict()

export type SearchNotebooksInput = z.infer<typeof searchNotebooksSchema>
export interface NotebooksSearchResult {
  items: Notebook[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
