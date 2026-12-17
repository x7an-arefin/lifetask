export interface StoredObjectMetadata {
  key: string
  size: number
  contentType: string
  etag: string | null
}

export interface UploadRequest {
  key: string
  body: Uint8Array
  contentType: string
}

export interface PresignRequest {
  key: string
  expiresInSeconds: number
  contentType?: string
}

export interface SignedReadRequest {
  key: string
  expires: number
  signature: string
}

export interface StorageHealth {
  state: 'ready' | 'unavailable' | 'misconfigured'
  detail: string
}

export abstract class StorageProvider {
  abstract readonly name: string
  abstract upload(request: UploadRequest): Promise<StoredObjectMetadata>
  abstract download(key: string): Promise<Uint8Array | null>
  abstract delete(key: string): Promise<void>
  abstract metadata(key: string): Promise<StoredObjectMetadata | null>
  abstract exists(key: string): Promise<boolean>
  abstract presignDownload(request: PresignRequest): Promise<string>
  abstract presignUpload(request: PresignRequest): Promise<string>
  abstract readSigned(request: SignedReadRequest): Promise<Uint8Array | null>
  abstract health(): Promise<StorageHealth>
}
