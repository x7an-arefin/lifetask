import { searchTimeBlocksSchema, type SearchTimeBlocksInput } from './time-blocks.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createTimeBlockSchema,
  listTimeBlocksSchema,
  timeBlockIdSchema,
  updateTimeBlockSchema,
  type ListTimeBlocksInput,
  type TimeBlockAttributes,
  type TimeBlockIdInput,
  type UpdateTimeBlockInput
} from './time-blocks.schemas.js'

export async function preListTimeBlocks(context: PreContext): Promise<PreResult<ListTimeBlocksInput>> {
  const parsed = listTimeBlocksSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preTimeBlockId(context: PreContext): Promise<PreResult<TimeBlockIdInput>> {
  const parsed = timeBlockIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid time block id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateTimeBlock(context: PreContext): Promise<PreResult<TimeBlockAttributes>> {
  const parsed = createTimeBlockSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid time block', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateTimeBlock(context: PreContext): Promise<PreResult<UpdateTimeBlockInput>> {
  const id = timeBlockIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid time block id', 400, { issues: issuesOf(id.error) })
  const changes = updateTimeBlockSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid time block changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchTimeBlocks(context: PreContext): Promise<PreResult<SearchTimeBlocksInput>> {
  const parsed = searchTimeBlocksSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
