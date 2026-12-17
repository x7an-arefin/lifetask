import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  fromTemplateBodySchema,
  publishNoteBodySchema,
  shareIdParamSchema,
  slugParamSchema,
  type FromTemplateInput,
  type PublishNoteInput,
  type ShareIdParam,
  type SlugParam
} from './shared-notes.schemas.js'

export async function preSlug(context: PreContext): Promise<PreResult<SlugParam>> {
  const parsed = slugParamSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('NOT_FOUND', 'Shared note not found', 404)
  return preOk(parsed.data)
}

export async function preShareId(context: PreContext): Promise<PreResult<ShareIdParam>> {
  const parsed = shareIdParamSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Share identifier must be a valid UUID', 400)
  return preOk(parsed.data)
}

export async function prePublishNote(context: PreContext): Promise<PreResult<PublishNoteInput>> {
  const parsed = publishNoteBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid publish payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preFromTemplate(context: PreContext): Promise<PreResult<FromTemplateInput>> {
  const parsed = fromTemplateBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid template instantiation payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
