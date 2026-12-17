import type { SearchJournalEntriesInput, JournalEntriesSearchResult } from './journal-entries.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListJournalEntriesInput, JournalEntry, JournalEntryAttributes, JournalEntryIdInput, JournalEntryList, UpdateJournalEntryInput } from './journal-entries.schemas.js'

export const listJournalEntriesPost: PostHandlers<ListJournalEntriesInput, JournalEntry[], JournalEntryList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getJournalEntryPost: PostHandlers<JournalEntryIdInput, JournalEntry, JournalEntry> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createJournalEntryPost: PostHandlers<JournalEntryAttributes, JournalEntry, JournalEntry> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/journal-entries/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateJournalEntryPost: PostHandlers<UpdateJournalEntryInput, JournalEntry, JournalEntry> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteJournalEntryPost: PostHandlers<JournalEntryIdInput, JournalEntry, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchJournalEntriesPost: PostHandlers<SearchJournalEntriesInput, JournalEntriesSearchResult, JournalEntriesSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
