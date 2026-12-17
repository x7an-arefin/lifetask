import { z } from 'zod'

export const createContactSchema = z.object({
  firstName: z.string().min(1).max(255),
  lastName: z.string().max(255).nullable().default(null),
  nickname: z.string().max(255).nullable().default(null),
  avatarFileId: z.string().max(36).nullable().default(null),
  avatarColor: z.string().min(1).max(32),
  category: z.string().min(1).max(64),
  intention: z.string().min(1).max(32),
  reconnectCadence: z.string().max(120).nullable().default(null),
  reconnectIntervalDays: z.number().int().min(1).max(3650).nullable().default(null),
  lastConnectedAt: z.number().int().min(0).nullable().default(null),
  nextReconnectAt: z.number().int().min(0).nullable().default(null),
  birthday: z.string().max(32).nullable().default(null),
  customFieldsJson: z.string().max(10000).nullable().default(null),
  isArchived: z.boolean(),
  source: z.string().max(64).nullable().default(null),
  sourceId: z.string().max(255).nullable().default(null),
  isEncrypted: z.boolean(),
  encryptionNonce: z.string().max(64).nullable().default(null)
})

export const updateContactSchema = z
  .object({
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
    customFieldsJson: z.string().max(10000).nullable().optional(),
    isArchived: z.boolean().optional(),
    source: z.string().max(64).nullable().optional(),
    sourceId: z.string().max(255).nullable().optional(),
    isEncrypted: z.boolean().optional(),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const contactIdSchema = z.object({ id: z.uuid() })

export const listContactsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type ContactAttributes = z.infer<typeof createContactSchema>
export type ContactChanges = z.infer<typeof updateContactSchema>

export interface Contact extends ContactAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface ContactIdInput {
  id: string
}

export interface UpdateContactInput {
  id: string
  changes: ContactChanges
}

export interface ListContactsInput {
  limit: number
  offset: number
}

export interface ContactList {
  items: Contact[]
  limit: number
  offset: number
}

export const searchContactsSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["nextReconnectAt","lastConnectedAt","firstName","birthday","createdAt","updatedAt"]).default('nextReconnectAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  category: z.string().min(1).max(64).optional(),
  intention: z.string().min(1).max(32).optional()
}).strict()

export type SearchContactsInput = z.infer<typeof searchContactsSchema>
export interface ContactsSearchResult {
  items: Contact[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
