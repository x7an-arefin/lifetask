import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { habitsApiService } from './habits-api.service';
import { habitsTransformService } from './habits-transform.service';
import {
  habitFormSchema,
  type HabitGroupItem,
  type HabitItem,
  type WellbeingCheckinItem,
  type WellbeingSummary
} from './habits.model';

export class HabitsService {
  dates = $state<string[]>([]);
  groups = $state<HabitGroupItem[]>([]);
  wellbeingRows = $state<WellbeingCheckinItem[]>([]);
  wellbeing = $state<WellbeingSummary | null>(null);
  timeframe = $state('last_30_days');
  windowOffset = $state(0);
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formGroupId = $state('');
  formName = $state('');
  formDescription = $state('');
  formColor = $state('red');
  formPeriod = $state<'daily' | 'weekly'>('daily');
  formTrackingMode = $state<'once' | 'many_times'>('once');
  formTargetCount = $state(1);
  formPolarity = $state<'positive' | 'negative'>('positive');
  formDaysOfWeek = $state('mon,tue,wed,thu,fri,sat,sun');
  formScheduledTime = $state('');
  formTimeNeeded = $state('');
  groupSheetOpen = $state(false);
  editingGroupId = $state<string | null>(null);
  isSubmittingGroup = $state(false);
  newGroupName = $state('');
  formGroupColor = $state('blue');

  wellbeingByDate = $derived(
    Object.fromEntries(this.wellbeingRows.map((row) => [row.checkinDate, row]))
  );

  /**
  - @author arefin
  - @description Loads the habit matrix, well-being summary, and decrypted check-in logs
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const [matrix, summary, checkins] = await Promise.all([
        habitsApiService.getMatrix(10, this.windowOffset),
        this.timeframe === 'none'
          ? Promise.resolve(null)
          : habitsApiService.getWellbeingSummary(this.timeframe).catch(() => null),
        habitsApiService.listWellbeingCheckins().catch(() => [])
      ]);
      this.dates = matrix.dates ?? [];
      this.groups = matrix.groups ?? [];
      const merged = new Map<string, WellbeingCheckinItem>();
      for (const row of matrix.wellbeing ?? []) {
        merged.set(row.checkinDate, row);
      }
      for (const row of checkins) {
        merged.set(row.checkinDate, row);
      }
      this.wellbeingRows = [...merged.values()].sort((a, b) =>
        b.checkinDate.localeCompare(a.checkinDate)
      );
      this.wellbeing = summary;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load habits');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Shifts the visible habit matrix date window backward or forward
  */
  shiftWindow(delta: number): void {
    this.windowOffset = Math.max(0, this.windowOffset + delta);
    this.load();
  }

  /**
  - @author arefin
  - @description Refreshes well-being analytics cards and charts for a new timeframe
  */
  async changeTimeframe(nextTimeframe: string): Promise<void> {
    this.timeframe = nextTimeframe;
    if (nextTimeframe === 'none') {
      this.wellbeing = null;
      return;
    }
    this.wellbeing = await habitsApiService.getWellbeingSummary(nextTimeframe).catch(() => null);
  }

  /**
  - @author arefin
  - @description Tracks, decrements, or skips a habit completion cell for a date
  */
  async trackCell(
    habit: HabitItem,
    date: string,
    undo = false,
    options: { skip?: boolean } = {}
  ): Promise<void> {
    try {
      await habitsApiService.track(habit.id, date, undo ? -1 : 1, options);
      toast.success(
        options.skip ? 'Marked as skipped' : undo ? 'Habit entry updated' : 'Activity tracked. Keep it up!'
      );
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to track habit');
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new Habit Group folder
  */
  openCreateGroup(): void {
    this.editingGroupId = null;
    this.newGroupName = '';
    this.formGroupColor = 'blue';
    this.groupSheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated to rename an existing Habit Group
  */
  openEditGroup(group: { id: string | null; name: string }): void {
    if (!group.id) return;
    this.editingGroupId = group.id;
    this.newGroupName = group.name;
    this.formGroupColor = 'blue';
    this.groupSheetOpen = true;
  }

  /**
  - @author arefin
  - @description Creates or updates a Habit Group folder from the right-side form sheet
  */
  async createGroup(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = this.newGroupName.trim();
    if (!name) return;
    this.isSubmittingGroup = true;
    try {
      if (this.editingGroupId) {
        await habitsApiService.updateGroup(this.editingGroupId, {
          name,
          color: this.formGroupColor
        });
        toast.success('Habit group updated');
      } else {
        await habitsApiService.createGroup(name, this.groups.length, this.formGroupColor);
        toast.success('Habit group created');
      }
      this.newGroupName = '';
      this.editingGroupId = null;
      this.groupSheetOpen = false;
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save group');
    } finally {
      this.isSubmittingGroup = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new Habit
  */
  openCreate(): void {
    this.editingId = null;
    this.formGroupId = '';
    this.formName = '';
    this.formDescription = '';
    this.formColor = 'red';
    this.formPeriod = 'daily';
    this.formTrackingMode = 'once';
    this.formTargetCount = 1;
    this.formPolarity = 'positive';
    this.formDaysOfWeek = 'mon,tue,wed,thu,fri,sat,sun';
    this.formScheduledTime = '';
    this.formTimeNeeded = '';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated with an existing Habit
  */
  openEdit(habit: HabitItem): void {
    this.editingId = habit.id;
    this.formGroupId = habit.groupId ?? '';
    this.formName = habit.name;
    this.formDescription = habit.description ?? '';
    this.formColor = habit.color;
    this.formPeriod = habit.period === 'weekly' ? 'weekly' : 'daily';
    this.formTrackingMode = habit.trackingMode === 'many_times' ? 'many_times' : 'once';
    this.formTargetCount = habit.targetCount ?? 1;
    this.formPolarity = habit.polarity === 'negative' ? 'negative' : 'positive';
    this.formDaysOfWeek = habit.daysOfWeek || 'mon,tue,wed,thu,fri,sat,sun';
    this.formScheduledTime = habit.scheduledTime ?? '';
    this.formTimeNeeded = habit.timeNeededMinutes ? String(habit.timeNeededMinutes) : '';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and saves the Habit configuration form
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = habitFormSchema.safeParse({
      groupId: this.formGroupId || null,
      name: this.formName,
      description: this.formDescription,
      color: this.formColor,
      period: this.formPeriod,
      trackingMode: this.formTrackingMode,
      targetCount: Number(this.formTargetCount) || 1,
      polarity: this.formPolarity,
      daysOfWeek: this.formDaysOfWeek || 'mon,tue,wed,thu,fri,sat,sun',
      scheduledTime: this.formScheduledTime,
      timeNeededMinutes: this.formTimeNeeded.trim() ? Number(this.formTimeNeeded) : null
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid habit fields');
      return;
    }

    this.isSubmitting = true;
    try {
      const totalCount = this.groups.reduce((sum, g) => sum + g.habits.length, 0);
      if (this.editingId) {
        await habitsApiService.update(
          this.editingId,
          habitsTransformService.toUpdatePayload(parsed.data)
        );
        toast.success('Habit updated');
      } else {
        await habitsApiService.create(
          habitsTransformService.toCreatePayload(parsed.data, totalCount)
        );
        toast.success('Habit created');
      }
      this.sheetOpen = false;
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save habit');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Deletes a Habit definition
  */
  async deleteHabit(id: string): Promise<void> {
    try {
      await habitsApiService.remove(id);
      toast.success('Habit deleted');
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete habit');
    }
  }
}

export const [getHabitsService, setHabitsService] = createContext<HabitsService>();
