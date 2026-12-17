import { z } from 'zod'
import { isoDatePattern } from '../../shared/lifetask.js'

export const allIngestScopes = [
  'ingest:tasks',
  'ingest:notes',
  'ingest:journal',
  'ingest:habits',
  'ingest:contacts',
  'read:vault-key'
] as const

export type IngestScope = (typeof allIngestScopes)[number]

export const issueTokenBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    scopes: z.array(z.enum(allIngestScopes)).min(1).max(10).default([...allIngestScopes]),
    expiresAt: z.number().int().min(1).nullable().optional()
  })
  .strict()

export const tokenIdParamSchema = z.object({ id: z.uuid() })

export const ingestTaskBodySchema = z
  .object({
    areaId: z.uuid(),
    goalId: z.uuid().nullable().optional(),
    title: z.string().min(1).max(1000),
    description: z.string().max(50000).nullable().optional(),
    status: z.enum(['now', 'later', 'next', 'started', 'waiting']).optional(),
    motivation: z.enum(['must', 'should', 'want']).nullable().optional(),
    priority: z.number().int().min(-100).max(100).default(0),
    estimateMinutes: z.number().int().min(1).max(10080).nullable().optional(),
    scheduledDate: z.string().regex(isoDatePattern).nullable().optional(),
    source: z.string().min(1).max(64).default('api'),
    sourceId: z.string().min(1).max(255).nullable().optional(),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .strict()

export const ingestNoteBodySchema = z
  .object({
    notebookId: z.uuid().nullable().optional(),
    title: z.string().min(1).max(1000),
    content: z.string().max(100000).default(''),
    tags: z.array(z.string().max(64)).max(30).default([]),
    isPinned: z.boolean().default(false),
    source: z.string().min(1).max(64).default('api'),
    sourceId: z.string().min(1).max(255).nullable().optional(),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .strict()

export const ingestJournalBodySchema = z
  .object({
    entryDate: z.string().regex(isoDatePattern).optional(),
    title: z.string().max(500).nullable().optional(),
    content: z.string().min(1).max(100000),
    isHappyMemory: z.boolean().default(false),
    happyMemoryExcerpt: z.string().max(1000).nullable().optional(),
    source: z.string().min(1).max(64).default('api'),
    sourceId: z.string().min(1).max(255).nullable().optional(),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .strict()

export const ingestHabitBodySchema = z
  .object({
    habitId: z.uuid(),
    logDate: z.string().regex(isoDatePattern).optional(),
    count: z.number().int().min(1).max(100).default(1),
    note: z.string().max(500).nullable().optional(),
    source: z.string().min(1).max(32).default('api')
  })
  .strict()

export const ingestContactBodySchema = z
  .object({
    firstName: z.string().min(1).max(255),
    lastName: z.string().max(255).nullable().optional(),
    nickname: z.string().max(255).nullable().optional(),
    avatarColor: z.string().max(32).default('blue'),
    category: z.string().min(1).max(64).default('casual_friends'),
    intention: z.enum(['okay_as_it_is', 'want_to_improve', 'maintain', 'reconnect']).default('okay_as_it_is'),
    reconnectCadence: z.string().max(120).nullable().optional(),
    birthday: z.string().max(32).nullable().optional(),
    source: z.string().min(1).max(64).default('api'),
    sourceId: z.string().min(1).max(255).nullable().optional(),
    isEncrypted: z.boolean().default(false),
    encryptionNonce: z.string().max(64).nullable().optional()
  })
  .strict()

export interface VerifiedToken {
  tokenId: string
  ownerId: string
  scopes: string[]
}

export interface AuthedPayload<T> {
  token: VerifiedToken
  payload: T
}

export type IssueTokenInput = z.infer<typeof issueTokenBodySchema>
export type TokenIdParam = z.infer<typeof tokenIdParamSchema>
export type IngestTaskPayload = z.infer<typeof ingestTaskBodySchema>
export type IngestNotePayload = z.infer<typeof ingestNoteBodySchema>
export type IngestJournalPayload = z.infer<typeof ingestJournalBodySchema>
export type IngestHabitPayload = z.infer<typeof ingestHabitBodySchema>
export type IngestContactPayload = z.infer<typeof ingestContactBodySchema>

export interface IssuedTokenOutput {
  id: string
  name: string
  tokenPrefix: string
  scopes: string[]
  expiresAt: number | null
  createdAt: number
  token: string
}

export interface RevokedTokenOutput {
  id: string
  isRevoked: boolean
  revokedAt: number
}

export interface VaultPublicKeyOutput {
  algorithm: string
  publicKey: string
  keyVersion: number
}

export interface IngestRecordOutput {
  id: string
  entity: string
  deduplicated: boolean
}
