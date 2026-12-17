import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { isAppError } from '../../core/errors/app-error.js'
import { issuesOf } from '../../shared/validation.js'
import { fileIdSchema, localObjectSchema, type FileIdInput, type LocalObjectInput, type UploadInput } from './files.schemas.js'

export interface UploadRules {
  validate(bytes: Uint8Array, contentType: string): { contentType: string; extension: string }
}

const filenamePattern = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$/

export function preUploadFile(rules: UploadRules) {
  return async (context: PreContext): Promise<PreResult<UploadInput>> => {
    const body = context.raw.body
    if (!(body instanceof Uint8Array)) return preFail('VALIDATION_FAILED', 'A binary request body is required', 400)
    const filename = context.raw.headers.get('x-filename') ?? 'upload'
    if (!filenamePattern.test(filename)) return preFail('VALIDATION_FAILED', 'x-filename contains unsupported characters', 400)
    try {
      const verdict = rules.validate(body, context.raw.headers.get('content-type') ?? '')
      return preOk({ bytes: body, contentType: verdict.contentType, extension: verdict.extension, filename })
    } catch (error) {
      if (isAppError(error)) return preFail(error.code, error.message, error.status)
      throw error
    }
  }
}

export async function preFileId(context: PreContext): Promise<PreResult<FileIdInput>> {
  const parsed = fileIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid file id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preLocalObject(context: PreContext): Promise<PreResult<LocalObjectInput>> {
  const parsed = localObjectSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('FORBIDDEN', 'Invalid or missing signature', 403)
  return preOk(parsed.data)
}
