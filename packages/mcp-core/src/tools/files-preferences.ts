import { z } from 'zod'
import { fromBase64 } from '../api-client.js'
import { defineTool, type LifetaskToolDefinition } from '../types.js'

export const DEFAULT_USER_PREFERENCES = {
  appearance: 'dark',
  lightAccentColor: 'blue',
  defaultTaskTimeBlockMinutes: 60,
  defaultFocusMinutes: 25,
  wipLimit: 5,
  highlightNextUrgent: true,
  showAreaBadges: true,
  timerBellEnabled: true,
  extractTaskLinks: true,
  dimSidebarWhenIdle: true,
  habitGridDensity: 'medium',
  moodTimeframe: 'last_7_days',
  journalPinLocked: false,
  journalPinHash: null,
  contactsPinLocked: false,
  contactsPinHash: null,
  syncMode: 'cloud',
  syncServerUrl: null,
  weatherLocation: null,
  weatherUnit: 'fahrenheit',
  timezone: 'UTC'
} as const

export const uploadFileTool = defineTool({
  name: 'upload_file',
  title: 'Upload file attachment',
  description: 'Upload a base64-encoded binary or text attachment for notes, tasks, or contacts (POST /files).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    filename: z.string().min(1).max(255).describe('Filename including extension (e.g., "notes.txt", "sketch.png").'),
    contentBase64: z.string().min(1).describe('Base64-encoded file bytes.'),
    contentType: z.string().min(1).max(128).default('application/octet-stream').describe('MIME content type.')
  }),
  execute: (client, input, signal) => {
    const bytes = fromBase64(input.contentBase64)
    return client.uploadFile(input.filename, bytes, input.contentType, signal)
  }
})

export const getFileAssetTool = defineTool({
  name: 'get_file_asset',
  title: 'Get file metadata, download URL, or content',
  description:
    'Retrieve metadata (GET /files/{id}), a signed download URL (GET /files/{id}/download-url), or base64 content (GET /files/{id}/content) for a stored file.',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.string().uuid().describe('File asset UUID.'),
    mode: z.enum(['metadata', 'download_url', 'content']).default('metadata').describe('Whether to fetch metadata, a temporary signed link, or base64 bytes.')
  }),
  execute: (client, input, signal) => {
    if (input.mode === 'download_url') return client.get(`/files/${input.id}/download-url`, undefined, signal)
    if (input.mode === 'content') return client.downloadFile(`/files/${input.id}/content`, signal)
    return client.get(`/files/${input.id}`, undefined, signal)
  }
})

export const deleteFileTool = defineTool({
  name: 'delete_file',
  title: 'Delete file attachment',
  description: 'Permanently delete a stored file attachment by UUID (DELETE /files/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.string().uuid().describe('File asset UUID.')
  }),
  execute: (client, input, signal) => client.delete(`/files/${input.id}`, signal)
})

export const getUserPreferencesTool = defineTool({
  name: 'get_user_preferences',
  title: 'Get user preferences',
  description: 'Retrieve LifeTask workspace preferences including timezone, WIP limits, focus timer duration, and appearance (GET /user-preferences).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({}),
  execute: async (client, _input, signal) => {
    const res = await client.get<{ items?: unknown[] }>('/user-preferences', { limit: 10, offset: 0 }, signal)
    return {
      preference: res.items?.[0] ?? null,
      items: res.items ?? []
    }
  }
})

export const updateUserPreferencesTool = defineTool({
  name: 'update_user_preferences',
  title: 'Update user preferences',
  description:
    'Update existing workspace preferences (PATCH /user-preferences/{id}) or create them with sensible defaults if none exist yet (POST /user-preferences).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    preferenceId: z.string().uuid().optional().describe('Optional explicit preference record UUID.'),
    appearance: z.string().min(1).max(32).optional(),
    lightAccentColor: z.string().min(1).max(32).optional(),
    defaultTaskTimeBlockMinutes: z.number().int().min(5).max(480).optional(),
    defaultFocusMinutes: z.number().int().min(1).max(240).optional(),
    wipLimit: z.number().int().min(0).max(500).optional(),
    highlightNextUrgent: z.boolean().optional(),
    showAreaBadges: z.boolean().optional(),
    timerBellEnabled: z.boolean().optional(),
    extractTaskLinks: z.boolean().optional(),
    dimSidebarWhenIdle: z.boolean().optional(),
    habitGridDensity: z.string().min(1).max(32).optional(),
    moodTimeframe: z.string().min(1).max(32).optional(),
    weatherLocation: z.string().max(120).nullable().optional(),
    weatherUnit: z.string().min(1).max(32).optional(),
    timezone: z.string().min(1).max(64).optional()
  }),
  execute: async (client, input, signal) => {
    const changes: Record<string, unknown> = {}
    if (input.appearance !== undefined) changes.appearance = input.appearance
    if (input.lightAccentColor !== undefined) changes.lightAccentColor = input.lightAccentColor
    if (input.defaultTaskTimeBlockMinutes !== undefined) changes.defaultTaskTimeBlockMinutes = input.defaultTaskTimeBlockMinutes
    if (input.defaultFocusMinutes !== undefined) changes.defaultFocusMinutes = input.defaultFocusMinutes
    if (input.wipLimit !== undefined) changes.wipLimit = input.wipLimit
    if (input.highlightNextUrgent !== undefined) changes.highlightNextUrgent = input.highlightNextUrgent
    if (input.showAreaBadges !== undefined) changes.showAreaBadges = input.showAreaBadges
    if (input.timerBellEnabled !== undefined) changes.timerBellEnabled = input.timerBellEnabled
    if (input.extractTaskLinks !== undefined) changes.extractTaskLinks = input.extractTaskLinks
    if (input.dimSidebarWhenIdle !== undefined) changes.dimSidebarWhenIdle = input.dimSidebarWhenIdle
    if (input.habitGridDensity !== undefined) changes.habitGridDensity = input.habitGridDensity
    if (input.moodTimeframe !== undefined) changes.moodTimeframe = input.moodTimeframe
    if (input.weatherLocation !== undefined) changes.weatherLocation = input.weatherLocation
    if (input.weatherUnit !== undefined) changes.weatherUnit = input.weatherUnit
    if (input.timezone !== undefined) changes.timezone = input.timezone

    if (Object.keys(changes).length === 0) {
      throw new Error('At least one preference field must be provided.')
    }

    let targetId = input.preferenceId
    if (!targetId) {
      const existing = await client.get<{ items?: Array<{ id?: string }> }>('/user-preferences', { limit: 1, offset: 0 }, signal)
      targetId = existing.items?.[0]?.id
    }

    if (targetId) {
      return client.patch(`/user-preferences/${targetId}`, changes, signal)
    }

    return client.post(
      '/user-preferences',
      {
        ...DEFAULT_USER_PREFERENCES,
        ...changes
      },
      signal
    )
  }
})

export const filesPreferencesTools: readonly LifetaskToolDefinition[] = [
  uploadFileTool,
  getFileAssetTool,
  deleteFileTool,
  getUserPreferencesTool,
  updateUserPreferencesTool
]
