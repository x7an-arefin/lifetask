import { Module } from 'honestjs'
import { AccessTokensController } from './access-tokens.controller.js'

@Module({ controllers: [AccessTokensController] })
export class AccessTokensModule {}
