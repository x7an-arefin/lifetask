import { z } from 'zod'

export const createQuickNoteSchema = z.object({
  content: z.string().max(100000),
  lastPromotedTarget: z.string().max(32).nullable().default(null),
  lastPromotedId: z.string().max(36).nullable().default(null),
  lastPromotedAt: z.number().int().min(0).nullable().default(null),
  revision: z.number().int().min(1),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateQuickNoteSchema = z
  .object({
    content: z.string().max(100000).optional(),
    lastPromotedTarget: z.string().max(32).nullable().optional(),
    lastPromotedId: z.string().max(36).nullable().optional(),
    lastPromotedAt: z.number().int().min(0).nullable().optional(),
    revision: z.number().int().min(1).optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const quickNoteIdSchema = z.object({ id: z.uuid() })

export const listQuickNotesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type QuickNoteAttributes = z.infer<typeof createQuickNoteSchema>
export type QuickNoteChanges = z.infer<typeof updateQuickNoteSchema>

export interface QuickNote extends QuickNoteAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface QuickNoteIdInput {
  id: string
}

export interface UpdateQuickNoteInput {
  id: string
  changes: QuickNoteChanges
}

export interface ListQuickNotesInput {
  limit: number
  offset: number
}

export interface QuickNoteList {
  items: QuickNote[]
  limit: number
  offset: number
}
