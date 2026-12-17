import type { SearchSyncChangesInput, SyncChangesSearchResult } from './sync-changes.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListSyncChangesInput, SyncChange, SyncChangeAttributes, SyncChangeIdInput, SyncChangeList, UpdateSyncChangeInput } from './sync-changes.schemas.js'

export const listSyncChangesPost: PostHandlers<ListSyncChangesInput, SyncChange[], SyncChangeList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getSyncChangePost: PostHandlers<SyncChangeIdInput, SyncChange, SyncChange> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createSyncChangePost: PostHandlers<SyncChangeAttributes, SyncChange, SyncChange> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/sync-changes/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateSyncChangePost: PostHandlers<UpdateSyncChangeInput, SyncChange, SyncChange> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteSyncChangePost: PostHandlers<SyncChangeIdInput, SyncChange, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchSyncChangesPost: PostHandlers<SearchSyncChangesInput, SyncChangesSearchResult, SyncChangesSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
