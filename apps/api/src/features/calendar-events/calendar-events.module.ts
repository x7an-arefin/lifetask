import { Module } from 'honestjs'
import { CalendarEventsController } from './calendar-events.controller.js'

@Module({ controllers: [CalendarEventsController] })
export class CalendarEventsModule {}
