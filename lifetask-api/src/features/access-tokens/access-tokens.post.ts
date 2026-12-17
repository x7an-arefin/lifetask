import type { SearchAccessTokensInput, AccessTokensSearchResult } from './access-tokens.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListAccessTokensInput, AccessToken, AccessTokenAttributes, AccessTokenIdInput, AccessTokenList, UpdateAccessTokenInput } from './access-tokens.schemas.js'

export const listAccessTokensPost: PostHandlers<ListAccessTokensInput, AccessToken[], AccessTokenList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getAccessTokenPost: PostHandlers<AccessTokenIdInput, AccessToken, AccessToken> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createAccessTokenPost: PostHandlers<AccessTokenAttributes, AccessToken, AccessToken> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/access-tokens/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateAccessTokenPost: PostHandlers<UpdateAccessTokenInput, AccessToken, AccessToken> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteAccessTokenPost: PostHandlers<AccessTokenIdInput, AccessToken, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchAccessTokensPost: PostHandlers<SearchAccessTokensInput, AccessTokensSearchResult, AccessTokensSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
