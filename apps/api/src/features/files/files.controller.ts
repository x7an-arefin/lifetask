import type { Context } from 'hono'
import { Controller, Ctx, Delete, Get, Post } from 'honestjs'
import { AppConfig } from '../../core/config/app-config.js'
import { AppError } from '../../core/errors/app-error.js'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import type { Principal, SecurityRequirement } from '../../core/ports/auth.js'
import { StorageProvider } from '../../core/ports/storage.js'
import { generateStorageKey, validateUpload } from '../../core/storage/upload-policy.js'
import { newId } from '../../shared/ids.js'
import { Clock } from '../../shared/time.js'
import { deleteFilePost, downloadLinkPost, fileContentPost, getFilePost, localObjectPost, uploadFilePost } from './files.post.js'
import { preFileId, preLocalObject, preUploadFile } from './files.pre.js'
import { deleteFile, findFile, findFileByKey, insertFile, setFileStatus } from './files.repository.js'
import type { DownloadLink, FileContent, FileIdInput, FileView, LocalObjectInput, StoredFile, UploadInput } from './files.schemas.js'

function secured(action: 'create' | 'read' | 'delete'): SecurityRequirement {
  return { auth: 'session', permission: { resource: 'file', action } }
}

function owns(principal: Principal | null, file: StoredFile): boolean {
  return principal !== null && (file.ownerId === principal.userId || principal.roles.includes('admin'))
}

function notFound<T>(): ControllerResult<T> {
  return controllerFail('NOT_FOUND', 'File not found', 404)
}

/**
 * @openapi
 * components:
 *   schemas:
 *     File:
 *       type: object
 *       required: [id, filename, contentType, sizeBytes, status, createdAt]
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         filename:
 *           type: string
 *         contentType:
 *           type: string
 *         sizeBytes:
 *           type: integer
 *         status:
 *           type: string
 *           enum: [pending, stored, failed, deleting]
 *         createdAt:
 *           type: integer
 *           description: Unix epoch milliseconds
 *     DownloadLink:
 *       type: object
 *       required: [url, expiresInSeconds]
 *       properties:
 *         url:
 *           type: string
 *           format: uri
 *         expiresInSeconds:
 *           type: integer
 */
@Controller('files')
export class FilesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly storage: StorageProvider,
    private readonly config: AppConfig,
    private readonly clock: Clock
  ) {}

  private readonly uploadOperation: OperationDefinition<UploadInput, StoredFile, FileView> = {
    name: 'files.upload',
    mode: 'write',
    security: secured('create'),
    pre: (context) =>
      preUploadFile({
        validate: (bytes, contentType) => validateUpload(bytes, contentType, { maxBytes: this.config.env.STORAGE_MAX_BYTES, allowedMime: this.config.env.STORAGE_ALLOWED_MIME })
      })(context),
    controller: (context) => this.upload(context),
    post: uploadFilePost
  }

  private readonly getOperation: OperationDefinition<FileIdInput, StoredFile, FileView> = {
    name: 'files.get',
    mode: 'read',
    security: secured('read'),
    pre: preFileId,
    controller: (context) => this.find(context),
    post: getFilePost
  }

  private readonly linkOperation: OperationDefinition<FileIdInput, DownloadLink, DownloadLink> = {
    name: 'files.download-url',
    mode: 'read',
    security: secured('read'),
    pre: preFileId,
    controller: (context) => this.link(context),
    post: downloadLinkPost
  }

  private readonly contentOperation: OperationDefinition<FileIdInput, FileContent, Uint8Array> = {
    name: 'files.content',
    mode: 'read',
    security: secured('read'),
    pre: preFileId,
    controller: (context) => this.content(context),
    post: fileContentPost
  }

  private readonly localObjectOperation: OperationDefinition<LocalObjectInput, FileContent, Uint8Array> = {
    name: 'files.local-object',
    mode: 'read',
    security: { auth: 'public' },
    pre: preLocalObject,
    controller: (context) => this.localObject(context),
    post: localObjectPost
  }

  private readonly deleteOperation: OperationDefinition<FileIdInput, StoredFile, null> = {
    name: 'files.delete',
    mode: 'write',
    security: secured('delete'),
    pre: preFileId,
    controller: (context) => this.remove(context),
    post: deleteFilePost
  }

  /**
   * @openapi
   * /files:
   *   post:
   *     tags: [Files]
   *     summary: Upload a file after MIME, signature and size validation
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - in: header
   *         name: x-filename
   *         schema:
   *           type: string
   *           maxLength: 120
   *     requestBody:
   *       required: true
   *       content:
   *         application/octet-stream:
   *           schema:
   *             type: string
   *             format: binary
   *     responses:
   *       201:
   *         description: The stored file
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/File'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       413:
   *         $ref: '#/components/responses/PayloadTooLarge'
   *       415:
   *         $ref: '#/components/responses/UnsupportedMediaType'
   *       502:
   *         $ref: '#/components/responses/DependencyUnavailable'
   */
  @Post()
  create(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.uploadOperation, 'bytes')
  }

  /**
   * @openapi
   * /files/local/object:
   *   get:
   *     tags: [Files]
   *     summary: Serve a locally stored object through a signed, expiring URL
   *     parameters:
   *       - in: query
   *         name: key
   *         required: true
   *         schema:
   *           type: string
   *       - in: query
   *         name: expires
   *         required: true
   *         schema:
   *           type: integer
   *       - in: query
   *         name: signature
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: File bytes
   *         content:
   *           application/octet-stream:
   *             schema:
   *               type: string
   *               format: binary
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       501:
   *         $ref: '#/components/responses/NotSupported'
   */
  @Get('local/object')
  local(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.localObjectOperation, 'none')
  }

  /**
   * @openapi
   * /files/{id}:
   *   get:
   *     tags: [Files]
   *     summary: Fetch file metadata
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       200:
   *         description: File metadata
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/File'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Get(':id')
  get(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.getOperation, 'none')
  }

  /**
   * @openapi
   * /files/{id}/download-url:
   *   get:
   *     tags: [Files]
   *     summary: Create a short-lived presigned download URL
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       200:
   *         description: Presigned URL
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [data]
   *               properties:
   *                 data:
   *                   $ref: '#/components/schemas/DownloadLink'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   *       501:
   *         $ref: '#/components/responses/NotSupported'
   */
  @Get(':id/download-url')
  downloadUrl(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.linkOperation, 'none')
  }

  /**
   * @openapi
   * /files/{id}/content:
   *   get:
   *     tags: [Files]
   *     summary: Download file bytes through the API
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       200:
   *         description: File bytes
   *         content:
   *           application/octet-stream:
   *             schema:
   *               type: string
   *               format: binary
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Get(':id/content')
  download(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.contentOperation, 'none')
  }

  /**
   * @openapi
   * /files/{id}:
   *   delete:
   *     tags: [Files]
   *     summary: Delete a file and its stored object
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       204:
   *         description: The file was deleted
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       403:
   *         $ref: '#/components/responses/Forbidden'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   *       502:
   *         $ref: '#/components/responses/DependencyUnavailable'
   */
  @Delete(':id')
  destroy(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.deleteOperation, 'none')
  }

  private async upload(context: ControllerContext<UploadInput>): Promise<ControllerResult<StoredFile>> {
    const principal = context.principal
    if (principal === null) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const now = this.clock.now()
    const id = newId()
    const file: StoredFile = {
      id,
      ownerId: principal.userId,
      storageKey: generateStorageKey(principal.userId, id, context.input.extension),
      filename: context.input.filename,
      contentType: context.input.contentType,
      sizeBytes: context.input.bytes.byteLength,
      status: 'pending',
      createdAt: now,
      updatedAt: now
    }
    await insertFile(context.db, file)
    context.afterCommit({
      name: 'files.store',
      blocking: true,
      run: async (db) => {
        try {
          await this.storage.upload({ key: file.storageKey, body: context.input.bytes, contentType: file.contentType })
        } catch (cause) {
          await setFileStatus(db, id, 'failed', this.clock.now())
          throw new AppError('DEPENDENCY_UNAVAILABLE', 'The file could not be stored', { status: 502, cause })
        }
        await setFileStatus(db, id, 'stored', this.clock.now())
      }
    })
    return controllerOk(file)
  }

  private async find(context: ControllerContext<FileIdInput>): Promise<ControllerResult<StoredFile>> {
    const file = await findFile(context.db, context.input.id)
    if (file === null || !owns(context.principal, file)) return notFound()
    return controllerOk(file)
  }

  private async available(context: ControllerContext<FileIdInput>): Promise<ControllerResult<StoredFile>> {
    const found = await this.find(context)
    if (found.ok && found.value.status !== 'stored') return controllerFail('CONFLICT', 'The file is not available', 409)
    return found
  }

  private async link(context: ControllerContext<FileIdInput>): Promise<ControllerResult<DownloadLink>> {
    const found = await this.available(context)
    if (!found.ok) return found
    const expiresInSeconds = this.config.env.STORAGE_PRESIGN_TTL_SECONDS
    return controllerOk({ url: await this.storage.presignDownload({ key: found.value.storageKey, expiresInSeconds }), expiresInSeconds })
  }

  private async content(context: ControllerContext<FileIdInput>): Promise<ControllerResult<FileContent>> {
    const found = await this.available(context)
    if (!found.ok) return found
    const bytes = await this.storage.download(found.value.storageKey)
    if (bytes === null) return notFound()
    return controllerOk({ bytes, contentType: found.value.contentType, filename: found.value.filename })
  }

  private async localObject(context: ControllerContext<LocalObjectInput>): Promise<ControllerResult<FileContent>> {
    const bytes = await this.storage.readSigned(context.input)
    if (bytes === null) return controllerFail('FORBIDDEN', 'Invalid or expired signature', 403)
    const file = await findFileByKey(context.db, context.input.key)
    if (file === null || file.status !== 'stored') return notFound()
    return controllerOk({ bytes, contentType: file.contentType, filename: file.filename })
  }

  private async remove(context: ControllerContext<FileIdInput>): Promise<ControllerResult<StoredFile>> {
    const file = await findFile(context.db, context.input.id)
    if (file === null || !owns(context.principal, file)) return notFound()
    await setFileStatus(context.db, file.id, 'deleting', this.clock.now())
    context.afterCommit({
      name: 'files.remove',
      blocking: true,
      run: async (db) => {
        try {
          await this.storage.delete(file.storageKey)
        } catch (cause) {
          throw new AppError('DEPENDENCY_UNAVAILABLE', 'The stored object could not be removed', { status: 502, cause })
        }
        await deleteFile(db, file.id)
      }
    })
    return controllerOk(file)
  }
}
