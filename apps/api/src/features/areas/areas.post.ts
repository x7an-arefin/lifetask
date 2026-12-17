import type { SearchAreasInput, AreasSearchResult } from './areas.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListAreasInput, Area, AreaAttributes, AreaIdInput, AreaList, UpdateAreaInput } from './areas.schemas.js'

export const listAreasPost: PostHandlers<ListAreasInput, Area[], AreaList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getAreaPost: PostHandlers<AreaIdInput, Area, Area> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createAreaPost: PostHandlers<AreaAttributes, Area, Area> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/areas/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateAreaPost: PostHandlers<UpdateAreaInput, Area, Area> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteAreaPost: PostHandlers<AreaIdInput, Area, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchAreasPost: PostHandlers<SearchAreasInput, AreasSearchResult, AreasSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
