import { searchNotesSchema, type SearchNotesInput } from './notes.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createNoteSchema,
  listNotesSchema,
  noteIdSchema,
  updateNoteSchema,
  type ListNotesInput,
  type NoteAttributes,
  type NoteIdInput,
  type UpdateNoteInput
} from './notes.schemas.js'

export async function preListNotes(context: PreContext): Promise<PreResult<ListNotesInput>> {
  const parsed = listNotesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preNoteId(context: PreContext): Promise<PreResult<NoteIdInput>> {
  const parsed = noteIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid note id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateNote(context: PreContext): Promise<PreResult<NoteAttributes>> {
  const parsed = createNoteSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid note', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateNote(context: PreContext): Promise<PreResult<UpdateNoteInput>> {
  const id = noteIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid note id', 400, { issues: issuesOf(id.error) })
  const changes = updateNoteSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid note changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchNotes(context: PreContext): Promise<PreResult<SearchNotesInput>> {
  const parsed = searchNotesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
