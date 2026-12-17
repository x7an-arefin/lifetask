import type { SearchJournalTemplatesInput, JournalTemplatesSearchResult } from './journal-templates.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListJournalTemplatesInput, JournalTemplate, JournalTemplateAttributes, JournalTemplateIdInput, JournalTemplateList, UpdateJournalTemplateInput } from './journal-templates.schemas.js'

export const listJournalTemplatesPost: PostHandlers<ListJournalTemplatesInput, JournalTemplate[], JournalTemplateList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getJournalTemplatePost: PostHandlers<JournalTemplateIdInput, JournalTemplate, JournalTemplate> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createJournalTemplatePost: PostHandlers<JournalTemplateAttributes, JournalTemplate, JournalTemplate> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/journal-templates/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateJournalTemplatePost: PostHandlers<UpdateJournalTemplateInput, JournalTemplate, JournalTemplate> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteJournalTemplatePost: PostHandlers<JournalTemplateIdInput, JournalTemplate, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchJournalTemplatesPost: PostHandlers<SearchJournalTemplatesInput, JournalTemplatesSearchResult, JournalTemplatesSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
