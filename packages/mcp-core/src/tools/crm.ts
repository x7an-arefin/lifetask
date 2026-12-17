import { z } from 'zod'
import { defineTool, todayIsoDate, type LifetaskToolDefinition } from '../types.js'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD')

export const getOverdueRelationshipsTool = defineTool({
  name: 'get_overdue_relationships',
  title: 'Get overdue relationships',
  description: 'List CRM contacts whose nextReconnectAt timestamp is overdue (GET /crm-actions/overdue).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    asOf: z.number().int().min(0).optional().describe('Optional reference epoch milliseconds.')
  }),
  execute: (client, input, signal) => client.get('/crm-actions/overdue', input.asOf !== undefined ? { asOf: input.asOf } : undefined, signal)
})

export const getUpcomingBirthdaysTool = defineTool({
  name: 'get_upcoming_birthdays',
  title: 'Get upcoming birthdays',
  description: 'List contacts with birthdays occurring within the next N days (GET /crm-actions/upcoming-birthdays).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    daysAhead: z.number().int().min(1).max(366).default(30),
    asOf: z.number().int().min(0).optional()
  }),
  execute: (client, input, signal) =>
    client.get(
      '/crm-actions/upcoming-birthdays',
      {
        daysAhead: input.daysAhead,
        asOf: input.asOf
      },
      signal
    )
})

export const recordContactReconnectTool = defineTool({
  name: 'record_contact_reconnect',
  title: 'Record contact reconnection',
  description:
    'Log reaching out to a contact, advancing lastConnectedAt & nextReconnectAt and optionally creating a contact memory (POST /crm-actions/contacts/{id}/reconnect).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: true,
  inputSchema: z.object({
    contactId: z.string().uuid().describe('Contact UUID.'),
    reconnectedAt: z.number().int().min(0).optional().describe('Optional epoch milliseconds (defaults to now).'),
    memoryContent: z.string().max(50000).optional().describe('Optional memory/check-in note to attach to the contact timeline.'),
    kind: z.enum(['memory', 'note', 'checkin', 'gift']).default('checkin'),
    isHappyMemory: z.boolean().default(false)
  }),
  execute: (client, input, signal) =>
    client.post(
      `/crm-actions/contacts/${input.contactId}/reconnect`,
      {
        ...(input.reconnectedAt !== undefined ? { reconnectedAt: input.reconnectedAt } : {}),
        ...(input.memoryContent !== undefined ? { memoryContent: input.memoryContent } : {}),
        kind: input.kind,
        isHappyMemory: input.isHappyMemory,
        isEncrypted: false
      },
      signal
    )
})

export const searchContactsTool = defineTool({
  name: 'search_contacts',
  title: 'Search CRM contacts',
  description: 'Search contacts with optional category/intention filters and sorting (GET /contacts/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: true,
  inputSchema: z.object({
    q: z.string().trim().max(200).default('').describe('Search text matching first/last/nickname.'),
    category: z.string().min(1).max(64).optional().describe('Filter by category (e.g., family, close_friends, casual_friends, coworkers, acquaintance).'),
    intention: z.string().min(1).max(32).optional().describe('Filter by intention (e.g., invest_more, maintain, okay_as_it_is, let_drift).'),
    sort: z.enum(['nextReconnectAt', 'lastConnectedAt', 'firstName', 'birthday', 'createdAt', 'updatedAt']).default('nextReconnectAt'),
    order: z.enum(['asc', 'desc']).default('asc'),
    limit: z.number().int().min(1).max(100).default(20),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) =>
    client.get(
      '/contacts/search',
      {
        q: input.q,
        category: input.category,
        intention: input.intention,
        sort: input.sort,
        order: input.order,
        limit: input.limit,
        offset: input.offset
      },
      signal
    )
})

export const getContactTool = defineTool({
  name: 'get_contact',
  title: 'Get contact details',
  description: 'Fetch full metadata and custom fields for a single CRM contact (GET /contacts/{id}).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.string().uuid().describe('Contact UUID.')
  }),
  execute: (client, input, signal) => client.get(`/contacts/${input.id}`, undefined, signal)
})

export const createContactTool = defineTool({
  name: 'create_contact',
  title: 'Create CRM contact',
  description: 'Add a person to the Personal CRM with category, relationship intention, cadence, birthday, and custom fields (POST /contacts).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    firstName: z.string().min(1).max(255),
    lastName: z.string().max(255).nullable().optional(),
    nickname: z.string().max(255).nullable().optional(),
    avatarFileId: z.string().max(36).nullable().optional(),
    avatarColor: z.string().min(1).max(32).default('blue'),
    category: z.string().min(1).max(64).default('casual_friends'),
    intention: z.string().min(1).max(32).default('okay_as_it_is'),
    reconnectCadence: z.string().max(120).nullable().optional(),
    reconnectIntervalDays: z.number().int().min(1).max(3650).nullable().optional(),
    lastConnectedAt: z.number().int().min(0).nullable().optional(),
    nextReconnectAt: z.number().int().min(0).nullable().optional(),
    birthday: z.string().max(32).nullable().optional().describe('Birthday string (e.g., YYYY-MM-DD or MM-DD).'),
    customFields: z.array(z.record(z.string(), z.unknown())).max(100).optional().describe('Optional structured custom fields (serialized to customFieldsJson).'),
    customFieldsJson: z.string().max(10000).optional().describe('Raw JSON array string if customFields array is not provided.'),
    isArchived: z.boolean().default(false),
    source: z.string().max(64).default('mcp')
  }),
  execute: (client, input, signal) =>
    client.post(
      '/contacts',
      {
        firstName: input.firstName,
        lastName: input.lastName ?? null,
        nickname: input.nickname ?? null,
        avatarFileId: input.avatarFileId ?? null,
        avatarColor: input.avatarColor,
        category: input.category,
        intention: input.intention,
        reconnectCadence: input.reconnectCadence ?? null,
        reconnectIntervalDays: input.reconnectIntervalDays ?? null,
        lastConnectedAt: input.lastConnectedAt ?? null,
        nextReconnectAt: input.nextReconnectAt ?? null,
        birthday: input.birthday ?? null,
        customFieldsJson: input.customFields ? JSON.stringify(input.customFields) : (input.customFieldsJson ?? '[]'),
        isArchived: input.isArchived,
        source: input.source,
        sourceId: null,
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
})

export const updateContactTool = defineTool({
  name: 'update_contact',
  title: 'Update CRM contact',
  description: 'Partially update a CRM contact (PATCH /contacts/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.string().uuid().describe('Contact UUID.'),
    firstName: z.string().min(1).max(255).optional(),
    lastName: z.string().max(255).nullable().optional(),
    nickname: z.string().max(255).nullable().optional(),
    avatarFileId: z.string().max(36).nullable().optional(),
    avatarColor: z.string().min(1).max(32).optional(),
    category: z.string().min(1).max(64).optional(),
    intention: z.string().min(1).max(32).optional(),
    reconnectCadence: z.string().max(120).nullable().optional(),
    reconnectIntervalDays: z.number().int().min(1).max(3650).nullable().optional(),
    lastConnectedAt: z.number().int().min(0).nullable().optional(),
    nextReconnectAt: z.number().int().min(0).nullable().optional(),
    birthday: z.string().max(32).nullable().optional(),
    customFields: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
    customFieldsJson: z.string().max(10000).nullable().optional(),
    isArchived: z.boolean().optional()
  }),
  execute: (client, input, signal) => {
    const changes: Record<string, unknown> = {}
    if (input.firstName !== undefined) changes.firstName = input.firstName
    if (input.lastName !== undefined) changes.lastName = input.lastName
    if (input.nickname !== undefined) changes.nickname = input.nickname
    if (input.avatarFileId !== undefined) changes.avatarFileId = input.avatarFileId
    if (input.avatarColor !== undefined) changes.avatarColor = input.avatarColor
    if (input.category !== undefined) changes.category = input.category
    if (input.intention !== undefined) changes.intention = input.intention
    if (input.reconnectCadence !== undefined) changes.reconnectCadence = input.reconnectCadence
    if (input.reconnectIntervalDays !== undefined) changes.reconnectIntervalDays = input.reconnectIntervalDays
    if (input.lastConnectedAt !== undefined) changes.lastConnectedAt = input.lastConnectedAt
    if (input.nextReconnectAt !== undefined) changes.nextReconnectAt = input.nextReconnectAt
    if (input.birthday !== undefined) changes.birthday = input.birthday
    if (input.customFields !== undefined) {
      changes.customFieldsJson = JSON.stringify(input.customFields)
    } else if (input.customFieldsJson !== undefined) {
      changes.customFieldsJson = input.customFieldsJson
    }
    if (input.isArchived !== undefined) changes.isArchived = input.isArchived
    if (Object.keys(changes).length === 0) {
      throw new Error('At least one field must be provided to update a contact.')
    }
    return client.patch(`/contacts/${input.id}`, changes, signal)
  }
})

export const deleteContactTool = defineTool({
  name: 'delete_contact',
  title: 'Delete CRM contact',
  description: 'Permanently delete a contact by UUID (DELETE /contacts/{id}).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: true,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    id: z.string().uuid().describe('Contact UUID.')
  }),
  execute: (client, input, signal) => client.delete(`/contacts/${input.id}`, signal)
})

export const listContactMemoriesTool = defineTool({
  name: 'list_contact_memories',
  title: 'List or search contact memories',
  description: 'Search timeline memories, notes, check-ins, and gift records across contacts (GET /contact-memories/search).',
  scope: 'lifetask:read',
  readOnly: true,
  destructive: false,
  idempotent: true,
  includeInCompact: false,
  inputSchema: z.object({
    q: z.string().trim().max(200).default(''),
    contactId: z.string().min(1).max(36).optional(),
    kind: z.enum(['memory', 'note', 'checkin', 'gift']).optional(),
    memoryDate: z.string().min(1).max(32).optional(),
    sort: z.enum(['memoryDate', 'createdAt', 'updatedAt']).default('memoryDate'),
    order: z.enum(['asc', 'desc']).default('desc'),
    limit: z.number().int().min(1).max(100).default(20),
    offset: z.number().int().min(0).default(0)
  }),
  execute: (client, input, signal) =>
    client.get(
      '/contact-memories/search',
      {
        q: input.q,
        contactId: input.contactId,
        kind: input.kind,
        memoryDate: input.memoryDate,
        sort: input.sort,
        order: input.order,
        limit: input.limit,
        offset: input.offset
      },
      signal
    )
})

export const createContactMemoryTool = defineTool({
  name: 'create_contact_memory',
  title: 'Create contact memory',
  description: 'Add a memory, note, check-in, or gift entry to a contact timeline (POST /contact-memories).',
  scope: 'lifetask:write',
  readOnly: false,
  destructive: false,
  idempotent: false,
  includeInCompact: false,
  inputSchema: z.object({
    contactId: z.string().uuid().describe('Contact UUID.'),
    memoryDate: isoDate.optional().describe('Date in YYYY-MM-DD (defaults to today).'),
    kind: z.enum(['memory', 'note', 'checkin', 'gift']).default('memory'),
    content: z.string().max(50000),
    isHappyMemory: z.boolean().default(false)
  }),
  execute: (client, input, signal) =>
    client.post(
      '/contact-memories',
      {
        contactId: input.contactId,
        memoryDate: input.memoryDate ?? todayIsoDate(),
        kind: input.kind,
        content: input.content,
        isHappyMemory: input.isHappyMemory,
        isEncrypted: false,
        encryptionNonce: null
      },
      signal
    )
})

export const crmTools: readonly LifetaskToolDefinition[] = [
  getOverdueRelationshipsTool,
  getUpcomingBirthdaysTool,
  recordContactReconnectTool,
  searchContactsTool,
  getContactTool,
  createContactTool,
  updateContactTool,
  deleteContactTool,
  listContactMemoriesTool,
  createContactMemoryTool
]
