import type { SearchContactsInput, ContactsSearchResult } from './contacts.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListContactsInput, Contact, ContactAttributes, ContactIdInput, ContactList, UpdateContactInput } from './contacts.schemas.js'

export const listContactsPost: PostHandlers<ListContactsInput, Contact[], ContactList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getContactPost: PostHandlers<ContactIdInput, Contact, Contact> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createContactPost: PostHandlers<ContactAttributes, Contact, Contact> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/contacts/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateContactPost: PostHandlers<UpdateContactInput, Contact, Contact> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteContactPost: PostHandlers<ContactIdInput, Contact, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchContactsPost: PostHandlers<SearchContactsInput, ContactsSearchResult, ContactsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
