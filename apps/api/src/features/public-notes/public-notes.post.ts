import type { SearchPublicNotesInput, PublicNotesSearchResult } from './public-notes.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListPublicNotesInput, PublicNote, PublicNoteAttributes, PublicNoteIdInput, PublicNoteList, UpdatePublicNoteInput } from './public-notes.schemas.js'

export const listPublicNotesPost: PostHandlers<ListPublicNotesInput, PublicNote[], PublicNoteList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getPublicNotePost: PostHandlers<PublicNoteIdInput, PublicNote, PublicNote> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createPublicNotePost: PostHandlers<PublicNoteAttributes, PublicNote, PublicNote> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/public-notes/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updatePublicNotePost: PostHandlers<UpdatePublicNoteInput, PublicNote, PublicNote> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deletePublicNotePost: PostHandlers<PublicNoteIdInput, PublicNote, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchPublicNotesPost: PostHandlers<SearchPublicNotesInput, PublicNotesSearchResult, PublicNotesSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
