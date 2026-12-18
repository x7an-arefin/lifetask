import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { todayIsoDate } from '@shared/formatters/date';
import { calendarApiService } from './calendar-api.service';
import { calendarTransformService } from './calendar-transform.service';
import {
  timeBlockFormSchema,
  type CalendarEventItem,
  type NextHabitCard,
  type TimeBlockItem
} from './calendar.model';

export class CalendarService {
  selectedDate = $state(todayIsoDate());
  events = $state<CalendarEventItem[]>([]);
  timeBlocks = $state<TimeBlockItem[]>([]);
  nextHabit = $state<NextHabitCard | null>(null);
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editing = $state<TimeBlockItem | null>(null);
  formTitle = $state('');
  formStartHour = $state(9);
  formDuration = $state(60);
  formColor = $state('blue');

  /**
  - @author arefin
  - @description Loads external calendar events, time blocks, and Next Habit for the selected date
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const data = await calendarApiService.getDay(this.selectedDate);
      this.events = data.events ?? [];
      this.timeBlocks = data.timeBlocks ?? [];
      this.nextHabit = data.nextHabit ?? null;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load daily calendar');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to schedule a new time block
  */
  openEdit(block: TimeBlockItem): void {
    this.editing = block;
    this.formTitle = block.title ?? '';
    this.formStartHour = Math.floor(block.startMinute / 60);
    this.formDuration = block.durationMinutes;
    this.formColor = block.color;
    this.sheetOpen = true;
  }

  openCreate(hour = 9): void {
    this.editing = null;
    this.formTitle = '';
    this.formStartHour = hour;
    this.formDuration = 60;
    this.formColor = 'blue';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and creates a new time block
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = timeBlockFormSchema.safeParse({
      title: this.formTitle,
      blockDate: this.selectedDate,
      startHour: Number(this.formStartHour),
      startMinuteOffset: (this.editing?.startMinute ?? 0) % 60,
      durationMinutes: Number(this.formDuration),
      colorId: this.formColor
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid time block');
      return;
    }
    this.isSubmitting = true;
    try {
      const payload = calendarTransformService.toCreatePayload(parsed.data);
      if (this.editing) {
        const { title, startMinute, durationMinutes, color } = payload;
        await calendarApiService.updateTimeBlock(this.editing.id, { title, startMinute, durationMinutes, color });
      } else {
        await calendarApiService.createTimeBlock(payload);
      }
      this.sheetOpen = false;
      toast.success('Time block scheduled');
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to schedule time block');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Removes a scheduled time block
  */
  async removeBlock(id: string): Promise<void> {
    try {
      await calendarApiService.deleteTimeBlock(id);
      this.timeBlocks = this.timeBlocks.filter((item) => item.id !== id);
      toast.success('Time block removed');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to remove time block');
    }
  }

  /**
  - @author arefin
  - @description Completes or skips the Next Habit card
  */
  async trackNextHabit(habitId: string, status: 'completed' | 'skipped'): Promise<void> {
    try {
      await calendarApiService.trackHabit(habitId, status, this.selectedDate);
      toast.success(status === 'completed' ? 'Activity tracked. Keep it up!' : 'Skipped for today');
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to update habit');
    }
  }
}

export const [getCalendarService, setCalendarService] = createContext<CalendarService>();
