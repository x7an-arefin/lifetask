import { searchAccessTokensSchema, type SearchAccessTokensInput } from './access-tokens.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createAccessTokenSchema,
  listAccessTokensSchema,
  accessTokenIdSchema,
  updateAccessTokenSchema,
  type ListAccessTokensInput,
  type AccessTokenAttributes,
  type AccessTokenIdInput,
  type UpdateAccessTokenInput
} from './access-tokens.schemas.js'

export async function preListAccessTokens(context: PreContext): Promise<PreResult<ListAccessTokensInput>> {
  const parsed = listAccessTokensSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preAccessTokenId(context: PreContext): Promise<PreResult<AccessTokenIdInput>> {
  const parsed = accessTokenIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid access token id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateAccessToken(context: PreContext): Promise<PreResult<AccessTokenAttributes>> {
  const parsed = createAccessTokenSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid access token', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateAccessToken(context: PreContext): Promise<PreResult<UpdateAccessTokenInput>> {
  const id = accessTokenIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid access token id', 400, { issues: issuesOf(id.error) })
  const changes = updateAccessTokenSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid access token changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchAccessTokens(context: PreContext): Promise<PreResult<SearchAccessTokensInput>> {
  const parsed = searchAccessTokensSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
