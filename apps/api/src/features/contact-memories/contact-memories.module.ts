import { Module } from 'honestjs'
import { ContactMemoriesController } from './contact-memories.controller.js'

@Module({ controllers: [ContactMemoriesController] })
export class ContactMemoriesModule {}
