import { searchNotebooksSchema, type SearchNotebooksInput } from './notebooks.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createNotebookSchema,
  listNotebooksSchema,
  notebookIdSchema,
  updateNotebookSchema,
  type ListNotebooksInput,
  type NotebookAttributes,
  type NotebookIdInput,
  type UpdateNotebookInput
} from './notebooks.schemas.js'

export async function preListNotebooks(context: PreContext): Promise<PreResult<ListNotebooksInput>> {
  const parsed = listNotebooksSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preNotebookId(context: PreContext): Promise<PreResult<NotebookIdInput>> {
  const parsed = notebookIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid notebook id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateNotebook(context: PreContext): Promise<PreResult<NotebookAttributes>> {
  const parsed = createNotebookSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid notebook', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateNotebook(context: PreContext): Promise<PreResult<UpdateNotebookInput>> {
  const id = notebookIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid notebook id', 400, { issues: issuesOf(id.error) })
  const changes = updateNotebookSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid notebook changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchNotebooks(context: PreContext): Promise<PreResult<SearchNotebooksInput>> {
  const parsed = searchNotebooksSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
