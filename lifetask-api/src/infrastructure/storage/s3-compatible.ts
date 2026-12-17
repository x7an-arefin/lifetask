import { AwsClient } from 'aws4fetch'
import { AppError, errorMessage } from '../../core/errors/app-error.js'
import { StorageProvider, type PresignRequest, type StorageHealth, type StoredObjectMetadata, type UploadRequest } from '../../core/ports/storage.js'
import { assertStorageKey } from '../../core/storage/upload-policy.js'

export interface S3Options {
  name: 'b2' | 'r2'
  endpoint: string
  bucket: string
  region: string
  accessKeyId: string
  secretAccessKey: string
  fetch?: typeof fetch
}

export class S3CompatibleStorage extends StorageProvider {
  readonly name: string
  private readonly client: AwsClient
  private readonly http: typeof fetch

  constructor(private readonly options: S3Options) {
    super()
    this.name = options.name
    this.http = options.fetch ?? fetch
    this.client = new AwsClient({ accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey, service: 's3', region: options.region })
  }

  private url(key: string): string {
    const path = assertStorageKey(key).split('/').map(encodeURIComponent).join('/')
    return `${this.options.endpoint.replace(/\/$/, '')}/${this.options.bucket}/${path}`
  }

  private async call(url: string, init: RequestInit): Promise<Response> {
    const signed = await this.client.sign(url, init)
    try {
      return await this.http(signed)
    } catch (cause) {
      throw new AppError('DEPENDENCY_UNAVAILABLE', `${this.name} storage request failed`, { cause })
    }
  }

  private static meta(key: string, response: Response, fallbackSize = 0): StoredObjectMetadata {
    return {
      key,
      size: Number(response.headers.get('content-length') ?? fallbackSize),
      contentType: response.headers.get('content-type') ?? 'application/octet-stream',
      etag: response.headers.get('etag')
    }
  }

  async upload(request: UploadRequest): Promise<StoredObjectMetadata> {
    const response = await this.call(this.url(request.key), { method: 'PUT', body: request.body, headers: { 'content-type': request.contentType } })
    if (!response.ok) throw new AppError('DEPENDENCY_UNAVAILABLE', `${this.name} upload failed with status ${response.status}`)
    return { key: request.key, size: request.body.byteLength, contentType: request.contentType, etag: response.headers.get('etag') }
  }

  async download(key: string): Promise<Uint8Array | null> {
    const response = await this.call(this.url(key), { method: 'GET' })
    if (response.status === 404) return null
    if (!response.ok) throw new AppError('DEPENDENCY_UNAVAILABLE', `${this.name} download failed with status ${response.status}`)
    return new Uint8Array(await response.arrayBuffer())
  }

  async delete(key: string): Promise<void> {
    const response = await this.call(this.url(key), { method: 'DELETE' })
    if (!response.ok && response.status !== 404) throw new AppError('DEPENDENCY_UNAVAILABLE', `${this.name} delete failed with status ${response.status}`)
  }

  async metadata(key: string): Promise<StoredObjectMetadata | null> {
    const response = await this.call(this.url(key), { method: 'HEAD' })
    if (response.status === 404) return null
    if (!response.ok) throw new AppError('DEPENDENCY_UNAVAILABLE', `${this.name} metadata failed with status ${response.status}`)
    return S3CompatibleStorage.meta(key, response)
  }

  async exists(key: string): Promise<boolean> {
    return (await this.metadata(key)) !== null
  }

  private async presign(method: 'GET' | 'PUT', request: PresignRequest): Promise<string> {
    const url = new URL(this.url(request.key))
    url.searchParams.set('X-Amz-Expires', String(request.expiresInSeconds))
    const headers: Record<string, string> = method === 'PUT' && request.contentType ? { 'content-type': request.contentType } : {}
    const signed = await this.client.sign(url.toString(), { method, headers, aws: { signQuery: true, allHeaders: true } })
    return signed.url
  }

  presignDownload(request: PresignRequest): Promise<string> {
    return this.presign('GET', request)
  }

  presignUpload(request: PresignRequest): Promise<string> {
    return this.presign('PUT', request)
  }

  readSigned(): Promise<Uint8Array | null> {
    return Promise.reject(new AppError('NOT_SUPPORTED', 'Signed URLs for this provider are served by the storage service itself'))
  }

  async health(): Promise<StorageHealth> {
    try {
      const response = await this.call(`${this.options.endpoint.replace(/\/$/, '')}/${this.options.bucket}`, { method: 'HEAD' })
      if (response.ok) return { state: 'ready', detail: 'bucket reachable' }
      if (response.status === 401 || response.status === 403 || response.status === 404) return { state: 'misconfigured', detail: `bucket check returned ${response.status}` }
      return { state: 'unavailable', detail: `bucket check returned ${response.status}` }
    } catch (error) {
      return { state: 'unavailable', detail: errorMessage(error) }
    }
  }
}
