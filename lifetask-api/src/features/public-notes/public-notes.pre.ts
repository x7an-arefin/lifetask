import { searchPublicNotesSchema, type SearchPublicNotesInput } from './public-notes.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createPublicNoteSchema,
  listPublicNotesSchema,
  publicNoteIdSchema,
  updatePublicNoteSchema,
  type ListPublicNotesInput,
  type PublicNoteAttributes,
  type PublicNoteIdInput,
  type UpdatePublicNoteInput
} from './public-notes.schemas.js'

export async function preListPublicNotes(context: PreContext): Promise<PreResult<ListPublicNotesInput>> {
  const parsed = listPublicNotesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function prePublicNoteId(context: PreContext): Promise<PreResult<PublicNoteIdInput>> {
  const parsed = publicNoteIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid public note id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreatePublicNote(context: PreContext): Promise<PreResult<PublicNoteAttributes>> {
  const parsed = createPublicNoteSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid public note', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdatePublicNote(context: PreContext): Promise<PreResult<UpdatePublicNoteInput>> {
  const id = publicNoteIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid public note id', 400, { issues: issuesOf(id.error) })
  const changes = updatePublicNoteSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid public note changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchPublicNotes(context: PreContext): Promise<PreResult<SearchPublicNotesInput>> {
  const parsed = searchPublicNotesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
