import { Module } from 'honestjs'
import { CalendarConnectionsController } from './calendar-connections.controller.js'

@Module({ controllers: [CalendarConnectionsController] })
export class CalendarConnectionsModule {}
