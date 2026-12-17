import { z } from 'zod'

export const createAccessTokenSchema = z.object({
  name: z.string().min(1).max(120),
  tokenPrefix: z.string().min(1).max(32),
  tokenHash: z.string().min(1).max(64),
  scopes: z.string().min(1).max(255),
  lastUsedAt: z.number().int().min(0).nullable().default(null),
  expiresAt: z.number().int().min(0).nullable().default(null),
  isRevoked: z.boolean(),
  revokedAt: z.number().int().min(0).nullable().default(null)
})

export const updateAccessTokenSchema = z
  .object({
    name: z.string().min(1).max(120).optional(),
    tokenPrefix: z.string().min(1).max(32).optional(),
    tokenHash: z.string().min(1).max(64).optional(),
    scopes: z.string().min(1).max(255).optional(),
    lastUsedAt: z.number().int().min(0).nullable().optional(),
    expiresAt: z.number().int().min(0).nullable().optional(),
    isRevoked: z.boolean().optional(),
    revokedAt: z.number().int().min(0).nullable().optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const accessTokenIdSchema = z.object({ id: z.uuid() })

export const listAccessTokensSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type AccessTokenAttributes = z.infer<typeof createAccessTokenSchema>
export type AccessTokenChanges = z.infer<typeof updateAccessTokenSchema>

export interface AccessToken extends AccessTokenAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface AccessTokenIdInput {
  id: string
}

export interface UpdateAccessTokenInput {
  id: string
  changes: AccessTokenChanges
}

export interface ListAccessTokensInput {
  limit: number
  offset: number
}

export interface AccessTokenList {
  items: AccessToken[]
  limit: number
  offset: number
}

export const searchAccessTokensSchema = z.object({
  q: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["lastUsedAt","createdAt","updatedAt"]).default('lastUsedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  scopes: z.string().min(1).max(255).optional()
}).strict()

export type SearchAccessTokensInput = z.infer<typeof searchAccessTokensSchema>
export interface AccessTokensSearchResult {
  items: AccessToken[]
  total: number
  limit: number
  offset: number
  facets: Record<string, Array<{ value: string | null; count: number }>>
}
