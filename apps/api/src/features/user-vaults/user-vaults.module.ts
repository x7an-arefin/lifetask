import { Module } from 'honestjs'
import { UserVaultsController } from './user-vaults.controller.js'

@Module({ controllers: [UserVaultsController] })
export class UserVaultsModule {}
