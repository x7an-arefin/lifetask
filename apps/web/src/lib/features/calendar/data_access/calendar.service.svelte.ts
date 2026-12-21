import { createContext } from 'svelte';
import { goto } from '$app/navigation';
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
  - @description Shifts the active calendar date by a signed day delta and reloads day items
  */
  async shiftDate(deltaDays: number): Promise<void> {
    const base = new Date(`${this.selectedDate}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() + deltaDays);
    this.selectedDate = base.toISOString().slice(0, 10);
    await this.load();
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated with an existing time block
  */
  openEdit(block: TimeBlockItem): void {
    this.editing = block;
    this.formTitle = block.title ?? '';
    this.formStartHour = Math.floor(block.startMinute / 60);
    this.formDuration = block.durationMinutes;
    this.formColor = block.color;
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to schedule a new time block at the chosen hour
  */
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
  - @description Validates and saves a time block creation or update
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
        await calendarApiService.updateTimeBlock(this.editing.id, {
          title,
          startMinute,
          durationMinutes,
          color
        });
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
  - @description Schedules a task directly onto the selected day timeline at a target minute
  */
  async scheduleTask(
    task: { id: string; title: string; estimateMinutes: number | null },
    startMinute: number
  ): Promise<void> {
    try {
      await calendarApiService.createTimeBlock({
        itemType: 'task',
        itemId: task.id,
        title: task.title,
        blockDate: this.selectedDate,
        startMinute,
        durationMinutes: task.estimateMinutes ?? 60,
        color: 'blue',
        status: 'scheduled',
        isEncrypted: false,
        encryptionNonce: null
      });
      toast.success(`Scheduled "${task.title}"`);
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to schedule task');
    }
  }

  /**
  - @author arefin
  - @description Spawns a linked meeting note from a calendar event and opens Notes
  */
  async openOrSpawnMeetingNote(ev: CalendarEventItem): Promise<void> {
    if (ev.meetingNoteId) {
      await goto('/notes');
      return;
    }
    try {
      await calendarApiService.spawnMeetingNote(ev.id, {
        title: `${ev.title} (${this.selectedDate})`
      });
      toast.success('Meeting note created');
      await this.load();
      await goto('/notes');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to create meeting note');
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
