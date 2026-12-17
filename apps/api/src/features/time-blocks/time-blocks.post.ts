import type { SearchTimeBlocksInput, TimeBlocksSearchResult } from './time-blocks.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListTimeBlocksInput, TimeBlock, TimeBlockAttributes, TimeBlockIdInput, TimeBlockList, UpdateTimeBlockInput } from './time-blocks.schemas.js'

export const listTimeBlocksPost: PostHandlers<ListTimeBlocksInput, TimeBlock[], TimeBlockList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getTimeBlockPost: PostHandlers<TimeBlockIdInput, TimeBlock, TimeBlock> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createTimeBlockPost: PostHandlers<TimeBlockAttributes, TimeBlock, TimeBlock> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/time-blocks/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateTimeBlockPost: PostHandlers<UpdateTimeBlockInput, TimeBlock, TimeBlock> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteTimeBlockPost: PostHandlers<TimeBlockIdInput, TimeBlock, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchTimeBlocksPost: PostHandlers<SearchTimeBlocksInput, TimeBlocksSearchResult, TimeBlocksSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
