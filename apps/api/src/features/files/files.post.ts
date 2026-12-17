import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import { toFileView, type DownloadLink, type FileContent, type FileIdInput, type FileView, type LocalObjectInput, type StoredFile, type UploadInput } from './files.schemas.js'

export const uploadFilePost: PostHandlers<UploadInput, StoredFile, FileView> = {
  async onSuccess(context) {
    return postOk(201, toFileView({ ...context.value, status: 'stored' }), { location: `/files/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const getFilePost: PostHandlers<FileIdInput, StoredFile, FileView> = {
  async onSuccess(context) {
    return postOk(200, toFileView(context.value))
  },
  onFailure: noFailureAction
}

export const downloadLinkPost: PostHandlers<FileIdInput, DownloadLink, DownloadLink> = {
  async onSuccess(context) {
    return postOk(200, context.value, { 'cache-control': 'no-store' })
  },
  onFailure: noFailureAction
}

function contentHeaders(content: FileContent): Record<string, string> {
  return {
    'content-type': content.contentType,
    'content-disposition': `attachment; filename="${content.filename.replace(/[^A-Za-z0-9._-]/g, '_')}"`,
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, no-store'
  }
}

export const fileContentPost: PostHandlers<FileIdInput, FileContent, Uint8Array> = {
  async onSuccess(context) {
    return postOk(200, context.value.bytes, contentHeaders(context.value))
  },
  onFailure: noFailureAction
}

export const localObjectPost: PostHandlers<LocalObjectInput, FileContent, Uint8Array> = {
  async onSuccess(context) {
    return postOk(200, context.value.bytes, contentHeaders(context.value))
  },
  onFailure: noFailureAction
}

export const deleteFilePost: PostHandlers<FileIdInput, StoredFile, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}
