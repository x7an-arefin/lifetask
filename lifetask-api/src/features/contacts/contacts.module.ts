import { Module } from 'honestjs'
import { ContactsController } from './contacts.controller.js'

@Module({ controllers: [ContactsController] })
export class ContactsModule {}
