import { Module } from 'honestjs'
import { FilesController } from './files.controller.js'

@Module({ controllers: [FilesController] })
export class FilesModule {}
