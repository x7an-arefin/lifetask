import type { SearchWellbeingCheckinsInput, WellbeingCheckinsSearchResult } from './wellbeing-checkins.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListWellbeingCheckinsInput, WellbeingCheckin, WellbeingCheckinAttributes, WellbeingCheckinIdInput, WellbeingCheckinList, UpdateWellbeingCheckinInput } from './wellbeing-checkins.schemas.js'

export const listWellbeingCheckinsPost: PostHandlers<ListWellbeingCheckinsInput, WellbeingCheckin[], WellbeingCheckinList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getWellbeingCheckinPost: PostHandlers<WellbeingCheckinIdInput, WellbeingCheckin, WellbeingCheckin> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createWellbeingCheckinPost: PostHandlers<WellbeingCheckinAttributes, WellbeingCheckin, WellbeingCheckin> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/wellbeing-checkins/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateWellbeingCheckinPost: PostHandlers<UpdateWellbeingCheckinInput, WellbeingCheckin, WellbeingCheckin> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteWellbeingCheckinPost: PostHandlers<WellbeingCheckinIdInput, WellbeingCheckin, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchWellbeingCheckinsPost: PostHandlers<SearchWellbeingCheckinsInput, WellbeingCheckinsSearchResult, WellbeingCheckinsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
