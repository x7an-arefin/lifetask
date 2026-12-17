import { searchContactsSchema, type SearchContactsInput } from './contacts.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createContactSchema,
  listContactsSchema,
  contactIdSchema,
  updateContactSchema,
  type ListContactsInput,
  type ContactAttributes,
  type ContactIdInput,
  type UpdateContactInput
} from './contacts.schemas.js'

export async function preListContacts(context: PreContext): Promise<PreResult<ListContactsInput>> {
  const parsed = listContactsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preContactId(context: PreContext): Promise<PreResult<ContactIdInput>> {
  const parsed = contactIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid contact id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateContact(context: PreContext): Promise<PreResult<ContactAttributes>> {
  const parsed = createContactSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid contact', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateContact(context: PreContext): Promise<PreResult<UpdateContactInput>> {
  const id = contactIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid contact id', 400, { issues: issuesOf(id.error) })
  const changes = updateContactSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid contact changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchContacts(context: PreContext): Promise<PreResult<SearchContactsInput>> {
  const parsed = searchContactsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
