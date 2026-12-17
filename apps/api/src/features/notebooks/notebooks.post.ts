import type { SearchNotebooksInput, NotebooksSearchResult } from './notebooks.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListNotebooksInput, Notebook, NotebookAttributes, NotebookIdInput, NotebookList, UpdateNotebookInput } from './notebooks.schemas.js'

export const listNotebooksPost: PostHandlers<ListNotebooksInput, Notebook[], NotebookList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getNotebookPost: PostHandlers<NotebookIdInput, Notebook, Notebook> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createNotebookPost: PostHandlers<NotebookAttributes, Notebook, Notebook> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/notebooks/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateNotebookPost: PostHandlers<UpdateNotebookInput, Notebook, Notebook> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteNotebookPost: PostHandlers<NotebookIdInput, Notebook, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchNotebooksPost: PostHandlers<SearchNotebooksInput, NotebooksSearchResult, NotebooksSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
