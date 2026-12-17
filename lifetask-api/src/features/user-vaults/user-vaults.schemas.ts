import { z } from 'zod'

export const createUserVaultSchema = z.object({
  algorithm: z.string().min(1).max(64),
  kdfAlgorithm: z.string().min(1).max(32),
  kdfSalt: z.string().min(1).max(128),
  publicKey: z.string().min(1).max(256),
  encryptedPrivateKey: z.string().max(10000).nullable().default(null),
  encryptedPrivateKeyNonce: z.string().max(64).nullable().default(null),
  recoveryKitConfigured: z.boolean(),
  recoveryKitVerifiedAt: z.number().int().min(0).nullable().default(null),
  inboundEmailAlias: z.string().max(96).nullable().default(null),
  inboundEmailAreaId: z.string().max(36).nullable().default(null),
  keyVersion: z.number().int().min(1).max(1000)
})

export const updateUserVaultSchema = z
  .object({
    algorithm: z.string().min(1).max(64).optional(),
    kdfAlgorithm: z.string().min(1).max(32).optional(),
    kdfSalt: z.string().min(1).max(128).optional(),
    publicKey: z.string().min(1).max(256).optional(),
    encryptedPrivateKey: z.string().max(10000).nullable().optional(),
    encryptedPrivateKeyNonce: z.string().max(64).nullable().optional(),
    recoveryKitConfigured: z.boolean().optional(),
    recoveryKitVerifiedAt: z.number().int().min(0).nullable().optional(),
    inboundEmailAlias: z.string().max(96).nullable().optional(),
    inboundEmailAreaId: z.string().max(36).nullable().optional(),
    keyVersion: z.number().int().min(1).max(1000).optional()
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: 'At least one field is required' })

export const userVaultIdSchema = z.object({ id: z.uuid() })

export const listUserVaultsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export type UserVaultAttributes = z.infer<typeof createUserVaultSchema>
export type UserVaultChanges = z.infer<typeof updateUserVaultSchema>

export interface UserVault extends UserVaultAttributes {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface UserVaultIdInput {
  id: string
}

export interface UpdateUserVaultInput {
  id: string
  changes: UserVaultChanges
}

export interface ListUserVaultsInput {
  limit: number
  offset: number
}

export interface UserVaultList {
  items: UserVault[]
  limit: number
  offset: number
}
