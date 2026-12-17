import type { SearchNotesInput, NotesSearchResult } from './notes.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListNotesInput, Note, NoteAttributes, NoteIdInput, NoteList, UpdateNoteInput } from './notes.schemas.js'

export const listNotesPost: PostHandlers<ListNotesInput, Note[], NoteList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getNotePost: PostHandlers<NoteIdInput, Note, Note> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createNotePost: PostHandlers<NoteAttributes, Note, Note> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/notes/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateNotePost: PostHandlers<UpdateNoteInput, Note, Note> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteNotePost: PostHandlers<NoteIdInput, Note, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchNotesPost: PostHandlers<SearchNotesInput, NotesSearchResult, NotesSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
