import type { SearchSyncDevicesInput, SyncDevicesSearchResult } from './sync-devices.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListSyncDevicesInput, SyncDevice, SyncDeviceAttributes, SyncDeviceIdInput, SyncDeviceList, UpdateSyncDeviceInput } from './sync-devices.schemas.js'

export const listSyncDevicesPost: PostHandlers<ListSyncDevicesInput, SyncDevice[], SyncDeviceList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getSyncDevicePost: PostHandlers<SyncDeviceIdInput, SyncDevice, SyncDevice> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createSyncDevicePost: PostHandlers<SyncDeviceAttributes, SyncDevice, SyncDevice> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/sync-devices/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateSyncDevicePost: PostHandlers<UpdateSyncDeviceInput, SyncDevice, SyncDevice> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteSyncDevicePost: PostHandlers<SyncDeviceIdInput, SyncDevice, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchSyncDevicesPost: PostHandlers<SearchSyncDevicesInput, SyncDevicesSearchResult, SyncDevicesSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
