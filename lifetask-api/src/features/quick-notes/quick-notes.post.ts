import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListQuickNotesInput, QuickNote, QuickNoteAttributes, QuickNoteIdInput, QuickNoteList, UpdateQuickNoteInput } from './quick-notes.schemas.js'

export const listQuickNotesPost: PostHandlers<ListQuickNotesInput, QuickNote[], QuickNoteList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getQuickNotePost: PostHandlers<QuickNoteIdInput, QuickNote, QuickNote> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createQuickNotePost: PostHandlers<QuickNoteAttributes, QuickNote, QuickNote> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/quick-notes/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateQuickNotePost: PostHandlers<UpdateQuickNoteInput, QuickNote, QuickNote> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteQuickNotePost: PostHandlers<QuickNoteIdInput, QuickNote, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}
