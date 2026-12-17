import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createQuickNoteSchema,
  listQuickNotesSchema,
  quickNoteIdSchema,
  updateQuickNoteSchema,
  type ListQuickNotesInput,
  type QuickNoteAttributes,
  type QuickNoteIdInput,
  type UpdateQuickNoteInput
} from './quick-notes.schemas.js'

export async function preListQuickNotes(context: PreContext): Promise<PreResult<ListQuickNotesInput>> {
  const parsed = listQuickNotesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preQuickNoteId(context: PreContext): Promise<PreResult<QuickNoteIdInput>> {
  const parsed = quickNoteIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid quick note id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateQuickNote(context: PreContext): Promise<PreResult<QuickNoteAttributes>> {
  const parsed = createQuickNoteSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid quick note', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateQuickNote(context: PreContext): Promise<PreResult<UpdateQuickNoteInput>> {
  const id = quickNoteIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid quick note id', 400, { issues: issuesOf(id.error) })
  const changes = updateQuickNoteSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid quick note changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}
