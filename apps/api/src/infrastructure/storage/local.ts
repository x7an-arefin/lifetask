import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { AppError, errorMessage } from '../../core/errors/app-error.js'
import { StorageProvider, type PresignRequest, type SignedReadRequest, type StorageHealth, type StoredObjectMetadata, type UploadRequest } from '../../core/ports/storage.js'
import { hmacSha256Hex, sha256Hex, timingSafeEqualText } from '../../shared/crypto.js'
import { assertStorageKey } from '../../core/storage/upload-policy.js'

export interface LocalStorageOptions {
  directory: string
  publicBaseUrl: string
  signingSecret: string
  now?: () => number
}

interface Sidecar {
  contentType: string
  size: number
  etag: string
}

export async function verifyLocalSignature(secret: string, method: string, key: string, expires: number, signature: string, now: number): Promise<boolean> {
  if (!Number.isFinite(expires) || expires < now) return false
  const expected = await hmacSha256Hex(secret, `${method}\n${key}\n${expires}`)
  return timingSafeEqualText(expected, signature)
}

export class LocalStorage extends StorageProvider {
  readonly name = 'local'
  private readonly root: string
  private readonly now: () => number

  constructor(private readonly options: LocalStorageOptions) {
    super()
    this.root = resolve(options.directory)
    this.now = options.now ?? Date.now
  }

  private path(key: string): string {
    const target = resolve(this.root, assertStorageKey(key))
    if (!target.startsWith(this.root + sep)) throw new AppError('VALIDATION_FAILED', 'Invalid storage key')
    return target
  }

  async upload(request: UploadRequest): Promise<StoredObjectMetadata> {
    const target = this.path(request.key)
    await mkdir(dirname(target), { recursive: true })
    const etag = await sha256Hex(`${request.key}:${request.body.byteLength}:${this.now()}`)
    const sidecar: Sidecar = { contentType: request.contentType, size: request.body.byteLength, etag }
    await writeFile(target, request.body)
    await writeFile(`${target}.meta.json`, JSON.stringify(sidecar))
    return { key: request.key, ...sidecar }
  }

  async download(key: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(this.path(key)))
    } catch {
      return null
    }
  }

  async delete(key: string): Promise<void> {
    const target = this.path(key)
    await rm(target, { force: true })
    await rm(`${target}.meta.json`, { force: true })
  }

  async metadata(key: string): Promise<StoredObjectMetadata | null> {
    try {
      const sidecar = JSON.parse(await readFile(`${this.path(key)}.meta.json`, 'utf8')) as Sidecar
      return { key, ...sidecar }
    } catch {
      return null
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      await stat(this.path(key))
      return true
    } catch {
      return false
    }
  }

  private async presign(method: 'GET' | 'PUT', request: PresignRequest): Promise<string> {
    const key = assertStorageKey(request.key)
    const expires = this.now() + request.expiresInSeconds * 1000
    const signature = await hmacSha256Hex(this.options.signingSecret, `${method}\n${key}\n${expires}`)
    const url = new URL('/files/local/object', this.options.publicBaseUrl)
    url.searchParams.set('key', key)
    url.searchParams.set('expires', String(expires))
    url.searchParams.set('signature', signature)
    return url.toString()
  }

  presignDownload(request: PresignRequest): Promise<string> {
    return this.presign('GET', request)
  }

  presignUpload(request: PresignRequest): Promise<string> {
    return this.presign('PUT', request)
  }

  async readSigned(request: SignedReadRequest): Promise<Uint8Array | null> {
    const valid = await verifyLocalSignature(this.options.signingSecret, 'GET', request.key, request.expires, request.signature, this.now())
    return valid ? this.download(request.key) : null
  }

  async health(): Promise<StorageHealth> {
    try {
      await mkdir(this.root, { recursive: true })
      return { state: 'ready', detail: 'local directory writable' }
    } catch (error) {
      return { state: 'unavailable', detail: errorMessage(error) }
    }
  }
}
