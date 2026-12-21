import type {
  CalendarEventItem,
  DayPlanModel,
  RawCalendarEventRecord,
  RawDayPlanResponse,
  TimeBlockFormValues
} from './calendar.model';

/**
- @author arefin
- @description Converts epoch millisecond timestamps into local minutes since midnight
*/
function epochMsToMinutes(epochMs?: number): number {
  if (!epochMs || !Number.isFinite(epochMs)) return 0;
  const date = new Date(epochMs);
  return date.getHours() * 60 + date.getMinutes();
}

export const calendarTransformService = {
  /**
  - @author arefin
  - @description Normalizes raw external calendar event timestamps and meeting fields into UI models
  */
  fromApiEvent(raw: RawCalendarEventRecord): CalendarEventItem {
    const startMinute =
      typeof raw.startMinute === 'number'
        ? raw.startMinute
        : raw.isAllDay
          ? 0
          : epochMsToMinutes(raw.startAt);
    const computedEnd =
      typeof raw.endMinute === 'number'
        ? raw.endMinute
        : raw.isAllDay
          ? 1440
          : epochMsToMinutes(raw.endAt);
    return {
      id: raw.id,
      title: raw.title ?? 'Calendar Event',
      startMinute,
      endMinute: computedEnd > startMinute ? computedEnd : Math.min(1440, startMinute + 30),
      isAllDay: Boolean(raw.isAllDay),
      videoProvider: raw.videoProvider ?? null,
      meetingUrl: raw.videoJoinUrl ?? raw.meetingUrl ?? null,
      meetingNoteId: raw.meetingNoteId ?? null
    };
  },

  /**
  - @author arefin
  - @description Normalizes the daily planner API response into typed events, blocks, and next habit
  */
  fromApiDay(raw: RawDayPlanResponse, fallbackDate = ''): DayPlanModel {
    return {
      date: raw.date ?? fallbackDate,
      events: (raw.events ?? []).map((ev) => calendarTransformService.fromApiEvent(ev)),
      timeBlocks: (raw.timeBlocks ?? []).map((block) => ({
        ...block,
        title: block.title || 'Focus Block',
        color: block.color || 'blue'
      })),
      nextHabit: raw.nextHabit ?? null,
      pendingHabitsCount: raw.pendingHabitsCount ?? 0
    };
  },

  /**
  - @author arefin
  - @description Converts validated time block form values into an API create payload
  */
  toCreatePayload(values: TimeBlockFormValues): Record<string, unknown> {
    return {
      itemType: 'custom',
      itemId: null,
      title: values.title.trim(),
      blockDate: values.blockDate,
      startMinute: values.startHour * 60 + values.startMinuteOffset,
      durationMinutes: values.durationMinutes,
      color: values.colorId,
      status: 'scheduled',
      isEncrypted: false,
      encryptionNonce: null
    };
  }
};
