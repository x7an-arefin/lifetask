import { Module } from 'honestjs'
import { UserPreferencesController } from './user-preferences.controller.js'

@Module({ controllers: [UserPreferencesController] })
export class UserPreferencesModule {}
