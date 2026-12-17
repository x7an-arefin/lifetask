import { Module } from 'honestjs'
import { EmotionPresetsController } from './emotion-presets.controller.js'

@Module({ controllers: [EmotionPresetsController] })
export class EmotionPresetsModule {}
