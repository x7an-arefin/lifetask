import { searchContactMemoriesSchema, type SearchContactMemoriesInput } from './contact-memories.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createContactMemorySchema,
  listContactMemoriesSchema,
  contactMemoryIdSchema,
  updateContactMemorySchema,
  type ListContactMemoriesInput,
  type ContactMemoryAttributes,
  type ContactMemoryIdInput,
  type UpdateContactMemoryInput
} from './contact-memories.schemas.js'

export async function preListContactMemories(context: PreContext): Promise<PreResult<ListContactMemoriesInput>> {
  const parsed = listContactMemoriesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preContactMemoryId(context: PreContext): Promise<PreResult<ContactMemoryIdInput>> {
  const parsed = contactMemoryIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid contact memory id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateContactMemory(context: PreContext): Promise<PreResult<ContactMemoryAttributes>> {
  const parsed = createContactMemorySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid contact memory', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateContactMemory(context: PreContext): Promise<PreResult<UpdateContactMemoryInput>> {
  const id = contactMemoryIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid contact memory id', 400, { issues: issuesOf(id.error) })
  const changes = updateContactMemorySchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid contact memory changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchContactMemories(context: PreContext): Promise<PreResult<SearchContactMemoriesInput>> {
  const parsed = searchContactMemoriesSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
