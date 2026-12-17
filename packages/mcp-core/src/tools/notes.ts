import { z } from 'zod'
import { countWords, defineTool, type LifetaskToolDefinition } from '../types.js'

const notebookIdInput = z.string().uuid().optional().describe('Notebook UUID. Omit to create a new notebook; provide to update.')

export const listNotebooksTool = defineTool({
  name: 'list_notebooks',
  title: 'List notebooks',
  description: 'Search and list note notebooks with optional color/sortBy filters (GET /notebooks/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    q: z.string().trim().max(200).default('').describe('Optional search query matching notebook names.'),
    color: z.string().min(1).max(32).optional().describe('Optional color tag filter.'),
    sortBy: z.string().min(1).max(32).optional().describe('Optional filter matching notebook note sortBy setting.'),
    sort: z.enum(['sortOrder', 'name', 'createdAt', 'updatedAt']).default('sortOrder'),
    order: z.enum(['asc', 'desc']).default('asc'),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) =>
    client.get(
      '/notebooks/search',
      {
        q: input.q,
        color: input.color,
        sortBy: input.sortBy,
        sort: input.sort,
        order: input.order,
        limit: input.limit,
        offset: input.offset
      },
      signal
    )
})

export const upsertNotebookTool = defineTool({
  name: 'upsert_notebook',
  title: 'Create or update notebook',
  description: 'Create a notebook when id is omitted (POST /notebooks) or update an existing notebook (PATCH /notebooks/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    id: notebookIdInput,
    name: z.string().min(1).max(255).optional().describe('Notebook name (required when creating).'),
    icon: z.string().max(64).nullable().optional(),
    color: z.string().max(32).nullable().optional(),
    sortBy: z.string().min(1).max(32).optional().describe('How notes inside this notebook are sorted (default "updatedAt").'),
    sortOrderDir: z.string().min(1).max(32).optional().describe('Sort direction for notes inside this notebook ("asc" or "desc").'),
    sortOrder: z.number().int().min(0).optional(),
    isPinLocked: z.boolean().optional()
  }),
  execute: (client, input, signal) => {
    if (input.id) {
      const changes: Record<string, unknown> = {}
      if (input.name !== undefined) changes.name = input.name
      if (input.icon !== undefined) changes.icon = input.icon
      if (input.color !== undefined) changes.color = input.color
      if (input.sortBy !== undefined) changes.sortBy = input.sortBy
      if (input.sortOrderDir !== undefined) changes.sortOrderDir = input.sortOrderDir
      if (input.sortOrder !== undefined) changes.sortOrder = input.sortOrder
      if (input.isPinLocked !== undefined) changes.isPinLocked = input.isPinLocked
      if (Object.keys(changes).length === 0) {
        throw new Error('At least one field must be provided when updating a notebook.')
      }
      return client.patch(`/notebooks/${input.id}`, changes, signal)
    }

    if (!input.name) {
      throw new Error('name is required when creating a new notebook.')
    }

    return client.post(
      '/notebooks',
      {
        name: input.name,
        icon: input.icon ?? null,
        color: input.color ?? null,
        sortBy: input.sortBy ?? 'updatedAt',
        sortOrderDir: input.sortOrderDir ?? 'desc',
        isPinLocked: input.isPinLocked ?? false,
        pinHash: null,
        sortOrder: input.sortOrder ?? 0,
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
  }
})

export const searchNotesTool = defineTool({
  name: 'search_notes',
  title: 'Search notes',
  description: 'Search markdown notes across notebooks with optional notebookId/source filters and pagination (GET /notes/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    q: z.string().trim().max(200).default('').describe('Text search query matching note title or content.'),
    notebookId: z.string().min(1).max(36).optional().describe('Filter by notebook UUID.'),
    source: z.string().min(1).max(64).optional().describe('Filter by note source (e.g., "mcp", "meeting").'),
    sort: z.enum(['title', 'wordCount', 'createdAt', 'updatedAt']).default('updatedAt'),
    order: z.enum(['asc', 'desc']).default('desc'),
    limit: z.number().int().min(1).max(100).default(20),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) =>
    client.get(
      '/notes/search',
      {
        q: input.q,
        notebookId: input.notebookId,
        source: input.source,
        sort: input.sort,
        order: input.order,
        limit: input.limit,
        offset: input.offset
      },
      signal
    )
})

export const getNoteTool = defineTool({
  name: 'get_note',
  title: 'Get note',
  description: 'Fetch the full contents and metadata of a single note by UUID (GET /notes/{id}).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    id: z.string().uuid().describe('Note UUID.')
  }),
  execute: (client, input, signal) => client.get(`/notes/${input.id}`, undefined, signal)
})

export const createNoteTool = defineTool({
  name: 'create_note',
  title: 'Create note',
  description: 'Create a new markdown note or template, optionally filed inside a notebook with tags (POST /notes).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    title: z.string().min(1).max(1000).describe('Note title.'),
    content: z.string().max(100000).default('').describe('Markdown note content.'),
    notebookId: z.string().uuid().nullable().optional().describe('Optional notebook UUID.'),
    tags: z.array(z.string().min(1).max(64)).max(50).optional().describe('Optional list of tag names.'),
    isPinned: z.boolean().default(false),
    isTemplate: z.boolean().default(false),
    isArchived: z.boolean().default(false),
    calendarEventId: z.string().max(36).nullable().optional(),
    source: z.string().max(64).default('mcp')
  }),
  execute: (client, input, signal) =>
    client.post(
      '/notes',
      {
        notebookId: input.notebookId ?? null,
        title: input.title,
        content: input.content,
        tagsJson: input.tags ? JSON.stringify(input.tags) : '[]',
        isPinned: input.isPinned,
        isTemplate: input.isTemplate,
        isArchived: input.isArchived,
        calendarEventId: input.calendarEventId ?? null,
        source: input.source,
        sourceId: null,
        wordCount: countWords(input.content),
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
})

export const updateNoteTool = defineTool({
  name: 'update_note',
  title: 'Update note',
  description: 'Partially update a note title, content, notebook, tags, pin state, or archive state (PATCH /notes/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    id: z.string().uuid().describe('Note UUID.'),
    title: z.string().min(1).max(1000).optional(),
    content: z.string().max(100000).optional(),
    notebookId: z.string().uuid().nullable().optional(),
    tags: z.array(z.string().min(1).max(64)).max(50).optional(),
    isPinned: z.boolean().optional(),
    isTemplate: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    calendarEventId: z.string().max(36).nullable().optional()
  }),
  execute: (client, input, signal) => {
    const changes: Record<string, unknown> = {}
    if (input.title !== undefined) changes.title = input.title
    if (input.content !== undefined) {
      changes.content = input.content
      changes.wordCount = countWords(input.content)
    }
    if (input.notebookId !== undefined) changes.notebookId = input.notebookId
    if (input.tags !== undefined) changes.tagsJson = JSON.stringify(input.tags)
    if (input.isPinned !== undefined) changes.isPinned = input.isPinned
    if (input.isTemplate !== undefined) changes.isTemplate = input.isTemplate
    if (input.isArchived !== undefined) changes.isArchived = input.isArchived
    if (input.calendarEventId !== undefined) changes.calendarEventId = input.calendarEventId
    if (Object.keys(changes).length === 0) {
      throw new Error('At least one field must be provided to update a note.')
    }
    return client.patch(`/notes/${input.id}`, changes, signal)
  }
})

export const deleteNoteTool = defineTool({
  name: 'delete_note',
  title: 'Delete note',
  description: 'Permanently delete a note by UUID (DELETE /notes/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.string().uuid().describe('Note UUID.')
  }),
  execute: (client, input, signal) => client.delete(`/notes/${input.id}`, signal)
})

export const createNoteFromTemplateTool = defineTool({
  name: 'create_note_from_template',
  title: 'Create note from template',
  description: 'Instantiate a new note from a saved template note via POST /shared-notes/from-template.',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    templateId: z.string().uuid().describe('UUID of an existing note marked isTemplate=true.'),
    notebookId: z.string().uuid().nullable().optional().describe('Optional target notebook UUID.'),
    title: z.string().max(500).optional().describe('Optional override title for the new note.')
  }),
  execute: (client, input, signal) =>
    client.post(
      '/shared-notes/from-template',
      {
        templateId: input.templateId,
        ...(input.notebookId !== undefined ? { notebookId: input.notebookId } : {}),
        ...(input.title !== undefined ? { title: input.title } : {})
      },
      signal
    )
})

export const managePublicNoteShareTool = defineTool({
  name: 'manage_public_note_share',
  title: 'Publish or revoke public note share',
  description:
    'Publish a markdown snapshot of a note to a public URL slug (POST /shared-notes/publish) or revoke an active public share (POST /shared-notes/{id}/revoke).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    action: z.enum(['publish', 'revoke']).describe('Use "publish" to create/update a public share or "revoke" to disable an existing share.'),
    noteId: z.string().uuid().optional().describe('Required when action is "publish": UUID of the source note.'),
    title: z.string().min(1).max(500).optional().describe('Optional public share title when publishing (defaults to note title).'),
    content: z.string().max(100000).optional().describe('Optional public markdown content when publishing (defaults to note content).'),
    expiresAt: z.number().int().min(1).nullable().optional().describe('Optional expiration epoch milliseconds when publishing.'),
    shareId: z.string().uuid().optional().describe('Required when action is "revoke": UUID of the public share record.')
  }),
  execute: async (client, input, signal) => {
    if (input.action === 'revoke') {
      if (!input.shareId) {
        throw new Error('shareId is required when action is "revoke".')
      }
      return client.post(`/shared-notes/${input.shareId}/revoke`, undefined, signal)
    }

    if (!input.noteId) {
      throw new Error('noteId is required when action is "publish".')
    }

    let title = input.title
    let content = input.content
    if (title === undefined || content === undefined) {
      const note = await client.get<{ title?: string; content?: string }>(`/notes/${input.noteId}`, undefined, signal)
      title = title ?? note.title
      content = content ?? note.content ?? ''
    }
    if (!title) {
      throw new Error('Unable to resolve note title for publishing.')
    }

    return client.post(
      '/shared-notes/publish',
      {
        noteId: input.noteId,
        title,
        content,
        ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {})
      },
      signal
    )
  }
})

export const noteTools: readonly LifetaskToolDefinition[] = [
  listNotebooksTool,
  upsertNotebookTool,
  searchNotesTool,
  getNoteTool,
  createNoteTool,
  updateNoteTool,
  deleteNoteTool,
  createNoteFromTemplateTool,
  managePublicNoteShareTool
]
