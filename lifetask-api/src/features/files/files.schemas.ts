import { z } from 'zod'

export const fileIdSchema = z.object({ id: z.uuid() })

export const localObjectSchema = z.object({
  key: z.string().min(3).max(512),
  expires: z.coerce.number().int().positive(),
  signature: z.string().regex(/^[a-f0-9]{64}$/)
})

export type FileStatus = 'pending' | 'stored' | 'failed' | 'deleting'

export interface StoredFile {
  id: string
  ownerId: string
  storageKey: string
  filename: string
  contentType: string
  sizeBytes: number
  status: FileStatus
  createdAt: number
  updatedAt: number
}

export interface FileView {
  id: string
  filename: string
  contentType: string
  sizeBytes: number
  status: FileStatus
  createdAt: number
}

export interface UploadInput {
  bytes: Uint8Array
  contentType: string
  extension: string
  filename: string
}

export interface FileIdInput {
  id: string
}

export interface LocalObjectInput {
  key: string
  expires: number
  signature: string
}

export interface DownloadLink {
  url: string
  expiresInSeconds: number
}

export interface FileContent {
  bytes: Uint8Array
  contentType: string
  filename: string
}

export function toFileView(file: StoredFile): FileView {
  return { id: file.id, filename: file.filename, contentType: file.contentType, sizeBytes: file.sizeBytes, status: file.status, createdAt: file.createdAt }
}
