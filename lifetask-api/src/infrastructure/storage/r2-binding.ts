import { AppError, errorMessage } from '../../core/errors/app-error.js'
import { StorageProvider, type PresignRequest, type StorageHealth, type StoredObjectMetadata, type UploadRequest } from '../../core/ports/storage.js'
import type { R2BucketLike, R2ObjectLike } from '../../core/runtime/bindings.js'
import { assertStorageKey } from '../../core/storage/upload-policy.js'

function toMetadata(object: R2ObjectLike): StoredObjectMetadata {
  return { key: object.key, size: object.size, contentType: object.httpMetadata?.contentType ?? 'application/octet-stream', etag: object.etag }
}

export class R2BindingStorage extends StorageProvider {
  readonly name = 'r2'

  constructor(
    private readonly bucket: R2BucketLike,
    private readonly presigner: StorageProvider | null
  ) {
    super()
  }

  async upload(request: UploadRequest): Promise<StoredObjectMetadata> {
    const stored = await this.bucket.put(assertStorageKey(request.key), request.body, { httpMetadata: { contentType: request.contentType } })
    if (stored === null) throw new AppError('DEPENDENCY_UNAVAILABLE', 'r2 rejected the upload')
    return toMetadata(stored)
  }

  async download(key: string): Promise<Uint8Array | null> {
    const object = await this.bucket.get(assertStorageKey(key))
    return object === null ? null : new Uint8Array(await object.arrayBuffer())
  }

  delete(key: string): Promise<void> {
    return this.bucket.delete(assertStorageKey(key))
  }

  async metadata(key: string): Promise<StoredObjectMetadata | null> {
    const object = await this.bucket.head(assertStorageKey(key))
    return object === null ? null : toMetadata(object)
  }

  async exists(key: string): Promise<boolean> {
    return (await this.metadata(key)) !== null
  }

  private requirePresigner(): StorageProvider {
    if (this.presigner === null) {
      throw new AppError('NOT_SUPPORTED', 'Presigned URLs with the R2 binding require STORAGE_ENDPOINT, STORAGE_BUCKET and S3 API credentials')
    }
    return this.presigner
  }

  presignDownload(request: PresignRequest): Promise<string> {
    return this.requirePresigner().presignDownload(request)
  }

  presignUpload(request: PresignRequest): Promise<string> {
    return this.requirePresigner().presignUpload(request)
  }

  readSigned(): Promise<Uint8Array | null> {
    return Promise.reject(new AppError('NOT_SUPPORTED', 'Signed URLs for this provider are served by the storage service itself'))
  }

  async health(): Promise<StorageHealth> {
    try {
      await this.bucket.head('health/probe.txt')
      return { state: 'ready', detail: 'r2 binding reachable' }
    } catch (error) {
      return { state: 'unavailable', detail: errorMessage(error) }
    }
  }
}
