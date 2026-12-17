import { AppError } from '../errors/app-error.js'

interface Signature {
  mime: string
  extension: string
  matches(bytes: Uint8Array): boolean
}

function startsWith(bytes: Uint8Array, prefix: readonly number[], offset = 0): boolean {
  return prefix.every((value, index) => bytes[offset + index] === value)
}

function isText(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return true
  } catch {
    return false
  }
}

const signatures: readonly Signature[] = [
  { mime: 'image/png', extension: 'png', matches: (bytes) => startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { mime: 'image/jpeg', extension: 'jpg', matches: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]) },
  { mime: 'image/gif', extension: 'gif', matches: (bytes) => startsWith(bytes, [0x47, 0x49, 0x46, 0x38]) },
  { mime: 'image/webp', extension: 'webp', matches: (bytes) => startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8) },
  { mime: 'application/pdf', extension: 'pdf', matches: (bytes) => startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]) },
  { mime: 'text/plain', extension: 'txt', matches: isText }
]

export interface UploadPolicy {
  maxBytes: number
  allowedMime: readonly string[]
}

export interface ValidatedUpload {
  contentType: string
  extension: string
  size: number
}

export function validateUpload(bytes: Uint8Array, declaredType: string, policy: UploadPolicy): ValidatedUpload {
  const contentType = declaredType.split(';')[0]?.trim().toLowerCase() ?? ''
  if (bytes.byteLength === 0) throw new AppError('VALIDATION_FAILED', 'The uploaded file is empty')
  if (bytes.byteLength > policy.maxBytes) {
    throw new AppError('PAYLOAD_TOO_LARGE', `The uploaded file exceeds ${policy.maxBytes} bytes`)
  }
  if (!policy.allowedMime.includes(contentType)) {
    throw new AppError('UNSUPPORTED_MEDIA_TYPE', `Content type ${contentType || 'unknown'} is not allowed`)
  }
  const signature = signatures.find((candidate) => candidate.mime === contentType)
  if (!signature || !signature.matches(bytes)) {
    throw new AppError('UNSUPPORTED_MEDIA_TYPE', 'File content does not match the declared content type')
  }
  return { contentType, extension: signature.extension, size: bytes.byteLength }
}

const keyPattern = /^[A-Za-z0-9][A-Za-z0-9_-]*(\/[A-Za-z0-9][A-Za-z0-9_.-]*)+$/

export function assertStorageKey(key: string): string {
  if (key.length > 512 || !keyPattern.test(key) || key.includes('..')) {
    throw new AppError('VALIDATION_FAILED', 'Invalid storage key')
  }
  return key
}

export function generateStorageKey(ownerId: string, objectId: string, extension: string): string {
  const owner = ownerId.replace(/[^A-Za-z0-9_-]/g, '_')
  return assertStorageKey(`${owner}/${objectId}.${extension}`)
}
