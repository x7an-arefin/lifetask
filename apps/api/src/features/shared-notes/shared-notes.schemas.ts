import { z } from 'zod'

export const slugParamSchema = z.object({
  slug: z.string().min(4).max(96).regex(/^[A-Za-z0-9_-]+$/)
})

export const shareIdParamSchema = z.object({ id: z.uuid() })

export const publishNoteBodySchema = z
  .object({
    noteId: z.uuid(),
    title: z.string().min(1).max(500),
    content: z.string().max(100000),
    expiresAt: z.number().int().min(1).nullable().optional()
  })
  .strict()

export const fromTemplateBodySchema = z
  .object({
    templateId: z.uuid(),
    notebookId: z.uuid().nullable().optional(),
    title: z.string().max(500).optional()
  })
  .strict()

export type SlugParam = z.infer<typeof slugParamSchema>
export type ShareIdParam = z.infer<typeof shareIdParamSchema>
export type PublishNoteInput = z.infer<typeof publishNoteBodySchema>
export type FromTemplateInput = z.infer<typeof fromTemplateBodySchema>

export interface PublicNoteView {
  shareSlug: string
  title: string
  content: string
  publishedAt: number
  updatedAt: number
  expiresAt: number | null
}

export interface PublishedNoteOutput extends PublicNoteView {
  id: string
  noteId: string
  isActive: boolean
}

export interface RevokeShareOutput {
  id: string
  shareSlug: string
  isActive: boolean
}

export interface NoteFromTemplateOutput {
  noteId: string
  templateId: string
  title: string
  notebookId: string | null
}
