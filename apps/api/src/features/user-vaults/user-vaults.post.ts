import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListUserVaultsInput, UserVault, UserVaultAttributes, UserVaultIdInput, UserVaultList, UpdateUserVaultInput } from './user-vaults.schemas.js'

export const listUserVaultsPost: PostHandlers<ListUserVaultsInput, UserVault[], UserVaultList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getUserVaultPost: PostHandlers<UserVaultIdInput, UserVault, UserVault> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createUserVaultPost: PostHandlers<UserVaultAttributes, UserVault, UserVault> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/user-vaults/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateUserVaultPost: PostHandlers<UpdateUserVaultInput, UserVault, UserVault> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteUserVaultPost: PostHandlers<UserVaultIdInput, UserVault, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}
