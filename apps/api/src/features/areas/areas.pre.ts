import { searchAreasSchema, type SearchAreasInput } from './areas.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createAreaSchema,
  listAreasSchema,
  areaIdSchema,
  updateAreaSchema,
  type ListAreasInput,
  type AreaAttributes,
  type AreaIdInput,
  type UpdateAreaInput
} from './areas.schemas.js'

export async function preListAreas(context: PreContext): Promise<PreResult<ListAreasInput>> {
  const parsed = listAreasSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preAreaId(context: PreContext): Promise<PreResult<AreaIdInput>> {
  const parsed = areaIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid area id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateArea(context: PreContext): Promise<PreResult<AreaAttributes>> {
  const parsed = createAreaSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid area', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateArea(context: PreContext): Promise<PreResult<UpdateAreaInput>> {
  const id = areaIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid area id', 400, { issues: issuesOf(id.error) })
  const changes = updateAreaSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid area changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchAreas(context: PreContext): Promise<PreResult<SearchAreasInput>> {
  const parsed = searchAreasSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
