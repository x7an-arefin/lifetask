import { searchJournalEntriesSchema, type SearchJournalEntriesInput } from './journal-entries.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createJournalEntrySchema,
  listJournalEntriesSchema,
  journalEntryIdSchema,
  updateJournalEntrySchema,
  type ListJournalEntriesInput,
  type JournalEntryAttributes,
  type JournalEntryIdInput,
  type UpdateJournalEntryInput
} from './journal-entries.schemas.js'

export async function preListJournalEntries(context: PreContext): Promise<PreResult<ListJournalEntriesInput>> {
  const parsed = listJournalEntriesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preJournalEntryId(context: PreContext): Promise<PreResult<JournalEntryIdInput>> {
  const parsed = journalEntryIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid journal entry id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateJournalEntry(context: PreContext): Promise<PreResult<JournalEntryAttributes>> {
  const parsed = createJournalEntrySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid journal entry', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateJournalEntry(context: PreContext): Promise<PreResult<UpdateJournalEntryInput>> {
  const id = journalEntryIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid journal entry id', 400, { issues: issuesOf(id.error) })
  const changes = updateJournalEntrySchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid journal entry changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchJournalEntries(context: PreContext): Promise<PreResult<SearchJournalEntriesInput>> {
  const parsed = searchJournalEntriesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
