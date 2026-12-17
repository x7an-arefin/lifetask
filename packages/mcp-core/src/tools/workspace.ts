import { z } from 'zod'
import { defineTool, type LifetaskToolDefinition } from '../types.js'

export const checkApiHealthTool = defineTool({
  name: 'check_api_health',
  title: 'Check API health',
  description: 'Check liveness and dependency readiness (database, Better Auth, storage) of lifetask-api (GET /health/ready).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({}),
  execute: (client, _input, signal) => client.get('/health/ready', undefined, signal)
})

export const getWorkspaceContextTool = defineTool({
  name: 'get_workspace_context',
  title: 'Get workspace context',
  description:
    'Recommended first tool call: fetches top-bar counters (pending habits, overdue relationships, just-came-up tasks, active focus timer, vault status), Areas of Life, Goals, Habit Groups, Preferences, and active Quick Note in one call.',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    today: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe('Optional YYYY-MM-DD override for today.')
  }),
  execute: async (client, input, signal) => {
    const [overview, areas, goals, habitGroups, preferences, quickNotes] = await Promise.all([
      client.get('/workspace-sync/overview', input.today ? { today: input.today } : undefined, signal),
      client.get<{ items?: unknown[] }>('/areas', { limit: 100, offset: 0 }, signal),
      client.get<{ items?: unknown[] }>('/goals', { limit: 100, offset: 0 }, signal),
      client.get<{ items?: unknown[] }>('/habit-groups', { limit: 100, offset: 0 }, signal),
      client.get<{ items?: unknown[] }>('/user-preferences', { limit: 10, offset: 0 }, signal),
      client.get<{ items?: unknown[] }>('/quick-notes', { limit: 5, offset: 0 }, signal)
    ])
    return {
      overview,
      areas: areas.items ?? [],
      goals: goals.items ?? [],
      habitGroups: habitGroups.items ?? [],
      preferences: preferences.items ?? [],
      quickNote: quickNotes.items?.[0] ?? null
    }
  }
})

export const initializeWorkspaceDefaultsTool = defineTool({
  name: 'initialize_workspace_defaults',
  title: 'Initialize workspace defaults',
  description:
    'Idempotently initializes starter user_preferences and a default "Personal Life" Inbox Area of Life if the signed-in user does not have them yet.',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    timezone: z.string().min(1).max(64).default('UTC').describe('IANA timezone identifier (e.g., "UTC", "America/New_York").'),
    defaultAreaName: z.string().min(1).max(200).default('Personal Life').describe('Name for the starter Inbox area if none exist.'),
    defaultWorkflow: z
      .enum(['now_later', 'kanban', 'priority_list', 'plan_your_days', 'must_should_want', 'eisenhower_matrix'])
      .default('now_later')
      .describe('Initial prioritization workflow for the starter area.')
  }),
  execute: async (client, input, signal) => {
    const [existingPrefs, existingAreas] = await Promise.all([
      client.get<{ items?: unknown[] }>('/user-preferences', { limit: 1, offset: 0 }, signal),
      client.get<{ items?: unknown[] }>('/areas', { limit: 1, offset: 0 }, signal)
    ])

    let createdPreferences: unknown = existingPrefs.items?.[0] ?? null
    let initializedPreferences = false
    if ((existingPrefs.items?.length ?? 0) === 0) {
      createdPreferences = await client.post(
        '/user-preferences',
        {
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
          timezone: input.timezone
        },
        signal
      )
      initializedPreferences = true
    }

    let createdArea: unknown = existingAreas.items?.[0] ?? null
    let createdDefaultArea = false
    if ((existingAreas.items?.length ?? 0) === 0) {
      createdArea = await client.post(
        '/areas',
        {
          name: input.defaultAreaName,
          description: 'Default workspace inbox and personal tasks',
          icon: 'home',
          color: 'blue',
          workflow: input.defaultWorkflow,
          defaultSection: 'now',
          wipLimit: 5,
          showBadgeCount: true,
          isInbox: true,
          isArchived: false,
          sortOrder: 0,
          isEncrypted: false,
          encryptionNonce: null
        },
        signal
      )
      createdDefaultArea = true
    }

    return {
      initializedPreferences,
      createdDefaultArea,
      preferences: createdPreferences,
      defaultArea: createdArea
    }
  }
})

export const searchWorkspaceTool = defineTool({
  name: 'search_workspace',
  title: 'Search across workspace',
  description:
    'Cross-module global search across unencrypted tasks, goals, notes, journal entries, habits, and contacts (GET /workspace-sync/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    q: z.string().trim().min(1).max(200).describe('Search text across all modules.'),
    limitPerModule: z.number().int().min(1).max(50).default(10).describe('Max matches per module (1-50).')
  }),
  execute: (client, input, signal) => client.get('/workspace-sync/search', { q: input.q, limitPerModule: input.limitPerModule }, signal)
})

export const exportWorkspaceBackupTool = defineTool({
  name: 'export_workspace_backup',
  title: 'Export workspace backup',
  description:
    'Export a full user-scoped JSON backup archive with sensitive hashes and private key ciphertext redacted (GET /workspace-sync/export).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({}),
  execute: (client, _input, signal) => client.get('/workspace-sync/export', undefined, signal)
})

export const workspaceTools: readonly LifetaskToolDefinition[] = [
  checkApiHealthTool,
  getWorkspaceContextTool,
  initializeWorkspaceDefaultsTool,
  searchWorkspaceTool,
  exportWorkspaceBackupTool
]
