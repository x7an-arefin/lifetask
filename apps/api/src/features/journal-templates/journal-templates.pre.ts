import { searchJournalTemplatesSchema, type SearchJournalTemplatesInput } from './journal-templates.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createJournalTemplateSchema,
  listJournalTemplatesSchema,
  journalTemplateIdSchema,
  updateJournalTemplateSchema,
  type ListJournalTemplatesInput,
  type JournalTemplateAttributes,
  type JournalTemplateIdInput,
  type UpdateJournalTemplateInput
} from './journal-templates.schemas.js'

export async function preListJournalTemplates(context: PreContext): Promise<PreResult<ListJournalTemplatesInput>> {
  const parsed = listJournalTemplatesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preJournalTemplateId(context: PreContext): Promise<PreResult<JournalTemplateIdInput>> {
  const parsed = journalTemplateIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid journal template id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateJournalTemplate(context: PreContext): Promise<PreResult<JournalTemplateAttributes>> {
  const parsed = createJournalTemplateSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid journal template', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateJournalTemplate(context: PreContext): Promise<PreResult<UpdateJournalTemplateInput>> {
  const id = journalTemplateIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid journal template id', 400, { issues: issuesOf(id.error) })
  const changes = updateJournalTemplateSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid journal template changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchJournalTemplates(context: PreContext): Promise<PreResult<SearchJournalTemplatesInput>> {
  const parsed = searchJournalTemplatesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
