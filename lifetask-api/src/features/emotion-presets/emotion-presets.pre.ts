import { searchEmotionPresetsSchema, type SearchEmotionPresetsInput } from './emotion-presets.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createEmotionPresetSchema,
  listEmotionPresetsSchema,
  emotionPresetIdSchema,
  emotionPresetLookupSchema,
  updateEmotionPresetSchema,
  type ListEmotionPresetsInput,
  type EmotionPresetAttributes,
  type EmotionPresetIdInput,
  type UpdateEmotionPresetInput
} from './emotion-presets.schemas.js'

export async function preListEmotionPresets(context: PreContext): Promise<PreResult<ListEmotionPresetsInput>> {
  const parsed = listEmotionPresetsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preEmotionPresetId(context: PreContext): Promise<PreResult<EmotionPresetIdInput>> {
  const parsed = emotionPresetIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid emotion preset id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preEmotionPresetLookup(context: PreContext): Promise<PreResult<EmotionPresetIdInput>> {
  const parsed = emotionPresetLookupSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid emotion preset slug', 400, { issues: issuesOf(parsed.error) })
  return preOk({ id: parsed.data.id })
}

export async function preCreateEmotionPreset(context: PreContext): Promise<PreResult<EmotionPresetAttributes>> {
  const parsed = createEmotionPresetSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid emotion preset', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateEmotionPreset(context: PreContext): Promise<PreResult<UpdateEmotionPresetInput>> {
  const id = emotionPresetIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid emotion preset id', 400, { issues: issuesOf(id.error) })
  const changes = updateEmotionPresetSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid emotion preset changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchEmotionPresets(context: PreContext): Promise<PreResult<SearchEmotionPresetsInput>> {
  const parsed = searchEmotionPresetsSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
