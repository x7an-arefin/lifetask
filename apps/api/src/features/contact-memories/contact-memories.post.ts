import type { SearchContactMemoriesInput, ContactMemoriesSearchResult } from './contact-memories.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListContactMemoriesInput, ContactMemory, ContactMemoryAttributes, ContactMemoryIdInput, ContactMemoryList, UpdateContactMemoryInput } from './contact-memories.schemas.js'

export const listContactMemoriesPost: PostHandlers<ListContactMemoriesInput, ContactMemory[], ContactMemoryList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getContactMemoryPost: PostHandlers<ContactMemoryIdInput, ContactMemory, ContactMemory> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createContactMemoryPost: PostHandlers<ContactMemoryAttributes, ContactMemory, ContactMemory> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/contact-memories/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateContactMemoryPost: PostHandlers<UpdateContactMemoryInput, ContactMemory, ContactMemory> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteContactMemoryPost: PostHandlers<ContactMemoryIdInput, ContactMemory, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchContactMemoriesPost: PostHandlers<SearchContactMemoriesInput, ContactMemoriesSearchResult, ContactMemoriesSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
