import type { Context } from 'hono'
import { Controller, Ctx, Get, Post } from 'honestjs'
import { controllerFail, controllerOk, LifecycleOrchestrator, type ControllerContext, type ControllerResult, type OperationDefinition } from '../../core/lifecycle/index.js'
import { newId } from '../../shared/ids.js'
import { countWords, randomUrlToken } from '../../shared/lifetask.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../../shared/rows.js'
import { Clock } from '../../shared/time.js'
import { sharedPost } from './shared-notes.post.js'
import { preFromTemplate, prePublishNote, preShareId, preSlug } from './shared-notes.pre.js'
import type {
  FromTemplateInput,
  NoteFromTemplateOutput,
  PublishedNoteOutput,
  PublishNoteInput,
  PublicNoteView,
  RevokeShareOutput,
  ShareIdParam,
  SlugParam
} from './shared-notes.schemas.js'

type Row = Record<string, unknown>

@Controller('shared-notes')
export class SharedNotesController {
  constructor(
    private readonly lifecycle: LifecycleOrchestrator,
    private readonly clock: Clock
  ) {}

  private readonly publishOp: OperationDefinition<PublishNoteInput, PublishedNoteOutput, PublishedNoteOutput> = {
    name: 'shared-notes.publish',
    mode: 'write',
    security: { auth: 'session' },
    pre: prePublishNote,
    controller: (context) => this.publish(context),
    post: sharedPost(201)
  }

  private readonly fromTemplateOp: OperationDefinition<FromTemplateInput, NoteFromTemplateOutput, NoteFromTemplateOutput> = {
    name: 'shared-notes.from-template',
    mode: 'write',
    security: { auth: 'session' },
    pre: preFromTemplate,
    controller: (context) => this.createFromTemplate(context),
    post: sharedPost(201)
  }

  private readonly revokeOp: OperationDefinition<ShareIdParam, RevokeShareOutput, RevokeShareOutput> = {
    name: 'shared-notes.revoke',
    mode: 'write',
    security: { auth: 'session' },
    pre: preShareId,
    controller: (context) => this.revoke(context),
    post: sharedPost(200)
  }

  private readonly viewOp: OperationDefinition<SlugParam, PublicNoteView, PublicNoteView> = {
    name: 'shared-notes.view',
    mode: 'read',
    security: { auth: 'public' },
    pre: preSlug,
    controller: (context) => this.viewBySlug(context),
    post: sharedPost(200)
  }

  /**
   * @openapi
   * /shared-notes/publish:
   *   post:
   *     tags: [Shared Notes]
   *     summary: Publish a read-only unlisted public snapshot of an owned note with a random slug
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [noteId, title, content]
   *             properties:
   *               noteId:
   *                 type: string
   *                 format: uuid
   *               title:
   *                 type: string
   *               content:
   *                 type: string
   *               expiresAt:
   *                 type: [integer, 'null']
   *     responses:
   *       201:
   *         description: Published public share record
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('publish')
  publishNote(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.publishOp, 'json')
  }

  /**
   * @openapi
   * /shared-notes/from-template:
   *   post:
   *     tags: [Shared Notes]
   *     summary: Instantiate a new note from a saved note template
   *     security:
   *       - sessionCookie: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [templateId]
   *             properties:
   *               templateId:
   *                 type: string
   *                 format: uuid
   *               notebookId:
   *                 type: [string, 'null']
   *                 format: uuid
   *               title:
   *                 type: string
   *     responses:
   *       201:
   *         description: Newly created note from template
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post('from-template')
  fromTemplate(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.fromTemplateOp, 'json')
  }

  /**
   * @openapi
   * /shared-notes/{id}/revoke:
   *   post:
   *     tags: [Shared Notes]
   *     summary: Revoke an active public note share link
   *     security:
   *       - sessionCookie: []
   *     parameters:
   *       - $ref: '#/components/parameters/ResourceId'
   *     responses:
   *       200:
   *         description: Revoked share status
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       401:
   *         $ref: '#/components/responses/Unauthenticated'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Post(':id/revoke')
  revokeShare(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.revokeOp, 'none')
  }

  /**
   * @openapi
   * /shared-notes/{slug}:
   *   get:
   *     tags: [Shared Notes]
   *     summary: Read a single active non-expired public note by its unlisted slug without enumerating shares
   *     security: []
   *     parameters:
   *       - in: path
   *         name: slug
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Read-only public note snapshot
   *       404:
   *         $ref: '#/components/responses/NotFound'
   */
  @Get(':slug')
  view(@Ctx() c: Context): Promise<Response> {
    return this.lifecycle.handle(c, this.viewOp, 'none')
  }

  private async publish(context: ControllerContext<PublishNoteInput>): Promise<ControllerResult<PublishedNoteOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const noteRes = await context.db.query<Row>('SELECT id FROM notes WHERE id = ? AND owner_id = ?', [context.input.noteId, ownerId])
    if (!noteRes.rows[0]) return controllerFail('NOT_FOUND', 'Note not found', 404)
    const now = this.clock.now()
    const expiresAt = context.input.expiresAt ?? null
    if (expiresAt !== null && expiresAt <= now) return controllerFail('VALIDATION_FAILED', 'expiresAt must be in the future', 400)
    const id = newId()
    const shareSlug = randomUrlToken(24)
    await context.db.query(
      'INSERT INTO public_notes (id, owner_id, note_id, share_slug, title, content, is_active, expires_at, view_count, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, ownerId, context.input.noteId, shareSlug, context.input.title, context.input.content, true, expiresAt, 0, now, now, now]
    )
    return controllerOk({
      id,
      noteId: context.input.noteId,
      shareSlug,
      title: context.input.title,
      content: context.input.content,
      isActive: true,
      expiresAt,
      publishedAt: now,
      updatedAt: now
    })
  }

  private async revoke(context: ControllerContext<ShareIdParam>): Promise<ControllerResult<RevokeShareOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const res = await context.db.query<Row>('SELECT id, share_slug FROM public_notes WHERE id = ? AND owner_id = ?', [context.input.id, ownerId])
    const row = res.rows[0]
    if (!row) return controllerFail('NOT_FOUND', 'Shared note not found', 404)
    const now = this.clock.now()
    await context.db.query('UPDATE public_notes SET is_active = ?, updated_at = ? WHERE id = ? AND owner_id = ?', [false, now, context.input.id, ownerId])
    return controllerOk({ id: readText(row.id), shareSlug: readText(row.share_slug), isActive: false })
  }

  private async createFromTemplate(context: ControllerContext<FromTemplateInput>): Promise<ControllerResult<NoteFromTemplateOutput>> {
    const ownerId = context.principal?.userId
    if (!ownerId) return controllerFail('UNAUTHENTICATED', 'A valid session is required', 401)
    const tplRes = await context.db.query<Row>(
      'SELECT id, title, content, tags_json, is_encrypted, encryption_nonce FROM notes WHERE id = ? AND owner_id = ? AND is_template = ?',
      [context.input.templateId, ownerId, true]
    )
    const tpl = tplRes.rows[0]
    if (!tpl) return controllerFail('NOT_FOUND', 'Note template not found', 404)
    const now = this.clock.now()
    const noteId = newId()
    const title = context.input.title?.trim() || readText(tpl.title)
    const content = readText(tpl.content)
    const isEncrypted = readFlag(tpl.is_encrypted)
    const notebookId = context.input.notebookId ?? null
    await context.db.query(
      'INSERT INTO notes (id, owner_id, notebook_id, title, content, tags_json, is_pinned, is_template, is_archived, calendar_event_id, source, source_id, word_count, is_encrypted, encryption_nonce, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [noteId, ownerId, notebookId, title, content, readNullableText(tpl.tags_json) ?? '[]', false, false, false, null, 'template', context.input.templateId, isEncrypted ? 0 : countWords(content), isEncrypted, readNullableText(tpl.encryption_nonce), now, now]
    )
    return controllerOk({ noteId, templateId: context.input.templateId, title, notebookId })
  }

  private async viewBySlug(context: ControllerContext<SlugParam>): Promise<ControllerResult<PublicNoteView>> {
    const now = this.clock.now()
    const res = await context.db.query<Row>(
      'SELECT share_slug, title, content, is_active, expires_at, published_at, updated_at FROM public_notes WHERE share_slug = ? LIMIT 1',
      [context.input.slug]
    )
    const row = res.rows[0]
    if (!row || !readFlag(row.is_active)) return controllerFail('NOT_FOUND', 'Shared note not found', 404)
    const expiresAt = readNullableNumber(row.expires_at)
    if (expiresAt !== null && expiresAt <= now) return controllerFail('NOT_FOUND', 'Shared note not found', 404)
    return controllerOk({
      shareSlug: readText(row.share_slug),
      title: readText(row.title),
      content: readText(row.content),
      publishedAt: readNumber(row.published_at),
      updatedAt: readNumber(row.updated_at),
      expiresAt
    })
  }
}
