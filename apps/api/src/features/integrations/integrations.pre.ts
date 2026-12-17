import type { z } from 'zod'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { sha256Hex, timingSafeEqualText } from '../../shared/crypto.js'
import { extractBearerToken } from '../../shared/lifetask.js'
import { readFlag, readNullableNumber, readText } from '../../shared/rows.js'
import type { Clock } from '../../shared/time.js'
import { issuesOf } from '../../shared/validation.js'
import {
  issueTokenBodySchema,
  tokenIdParamSchema,
  type AuthedPayload,
  type IngestScope,
  type IssueTokenInput,
  type TokenIdParam,
  type VerifiedToken
} from './integrations.schemas.js'

type Row = Record<string, unknown>

export async function preIssueToken(context: PreContext): Promise<PreResult<IssueTokenInput>> {
  const parsed = issueTokenBodySchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid access token payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preTokenId(context: PreContext): Promise<PreResult<TokenIdParam>> {
  const parsed = tokenIdParamSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Token identifier must be a valid UUID', 400)
  return preOk(parsed.data)
}

async function verifyBearerToken(context: PreContext, clock: Clock, requiredScope: IngestScope): Promise<PreResult<VerifiedToken>> {
  const raw = extractBearerToken(context.raw.headers)
  if (raw === null || !raw.startsWith('lt_')) {
    return preFail('UNAUTHENTICATED', 'A valid Bearer access token is required', 401)
  }
  const digest = await sha256Hex(raw)
  const res = await context.reader.query<Row>(
    'SELECT id, owner_id, token_hash, scopes, expires_at, is_revoked FROM access_tokens WHERE token_hash = ? LIMIT 1',
    [digest]
  )
  const row = res.rows[0]
  if (!row) return preFail('UNAUTHENTICATED', 'Invalid access token', 401)
  const storedHash = readText(row.token_hash)
  if (!(await timingSafeEqualText(storedHash, digest))) {
    return preFail('UNAUTHENTICATED', 'Invalid access token', 401)
  }
  if (readFlag(row.is_revoked)) {
    return preFail('UNAUTHENTICATED', 'Access token has been revoked', 401)
  }
  const expiresAt = readNullableNumber(row.expires_at)
  if (expiresAt !== null && expiresAt <= clock.now()) {
    return preFail('UNAUTHENTICATED', 'Access token has expired', 401)
  }
  const scopes = readText(row.scopes)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!scopes.includes(requiredScope)) {
    return preFail('FORBIDDEN', `Access token lacks scope ${requiredScope}`, 403)
  }
  return preOk({ tokenId: readText(row.id), ownerId: readText(row.owner_id), scopes })
}

export function preIngestKey(clock: Clock) {
  return (context: PreContext): Promise<PreResult<VerifiedToken>> => verifyBearerToken(context, clock, 'read:vault-key')
}

export function preIngest<T>(clock: Clock, requiredScope: IngestScope, schema: z.ZodType<T>) {
  return async (context: PreContext): Promise<PreResult<AuthedPayload<T>>> => {
    const auth = await verifyBearerToken(context, clock, requiredScope)
    if (!auth.ok) return auth
    const parsed = schema.safeParse(context.raw.body)
    if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid ingest payload', 400, { issues: issuesOf(parsed.error) })
    return preOk({ token: auth.input, payload: parsed.data })
  }
}
