import type { SearchEmotionPresetsInput, EmotionPresetsSearchResult } from './emotion-presets.schemas.js'
import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'
import type { ListEmotionPresetsInput, EmotionPreset, EmotionPresetAttributes, EmotionPresetIdInput, EmotionPresetList, UpdateEmotionPresetInput } from './emotion-presets.schemas.js'

export const listEmotionPresetsPost: PostHandlers<ListEmotionPresetsInput, EmotionPreset[], EmotionPresetList> = {
  async onSuccess(context) {
    return postOk(200, { items: context.value, limit: context.input.limit, offset: context.input.offset })
  },
  onFailure: noFailureAction
}

export const getEmotionPresetPost: PostHandlers<EmotionPresetIdInput, EmotionPreset, EmotionPreset> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const createEmotionPresetPost: PostHandlers<EmotionPresetAttributes, EmotionPreset, EmotionPreset> = {
  async onSuccess(context) {
    return postOk(201, context.value, { location: `/emotion-presets/${context.value.id}` })
  },
  onFailure: noFailureAction
}

export const updateEmotionPresetPost: PostHandlers<UpdateEmotionPresetInput, EmotionPreset, EmotionPreset> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}

export const deleteEmotionPresetPost: PostHandlers<EmotionPresetIdInput, EmotionPreset, null> = {
  async onSuccess() {
    return postOk(204, null)
  },
  onFailure: noFailureAction
}

export const searchEmotionPresetsPost: PostHandlers<SearchEmotionPresetsInput, EmotionPresetsSearchResult, EmotionPresetsSearchResult> = {
  async onSuccess(context) {
    return postOk(200, context.value)
  },
  onFailure: noFailureAction
}
