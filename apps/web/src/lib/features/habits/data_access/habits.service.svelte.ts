import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { habitsApiService } from './habits-api.service';
import { habitsTransformService } from './habits-transform.service';
import {
  habitFormSchema,
  type HabitGroupItem,
  type HabitItem,
  type WellbeingSummary
} from './habits.model';

export class HabitsService {
  dates = $state<string[]>([]);
  groups = $state<HabitGroupItem[]>([]);
  wellbeing = $state<WellbeingSummary | null>(null);
  timeframe = $state('last_30_days');
  windowOffset = $state(0);
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formName = $state('');
  formDescription = $state('');
  formColor = $state('red');
  formPeriod = $state<'daily' | 'weekly'>('daily');
  formTrackingMode = $state<'once' | 'many_times'>('once');
  formTargetCount = $state(1);
  formPolarity = $state<'positive' | 'negative'>('positive');
  formScheduledTime = $state('');
  formTimeNeeded = $state('');

  /**
  - @author arefin
  - @description Loads the habit matrix and well-being analytics summary
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const [matrix, summary] = await Promise.all([
        habitsApiService.getMatrix(10, this.windowOffset),
        this.timeframe === 'none'
          ? Promise.resolve(null)
          : habitsApiService.getWellbeingSummary(this.timeframe).catch(() => null)
      ]);
      this.dates = matrix.dates ?? [];
      this.groups = matrix.groups ?? [];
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
  - @description Refreshes only the well-being analytics cards for a new timeframe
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
  - @description Tracks or decrements a habit completion cell for a date
  */
  async trackCell(habit: HabitItem, date: string, undo = false): Promise<void> {
    try {
      await habitsApiService.track(habit.id, date, undo ? -1 : 1);
      toast.success(undo ? 'Habit entry updated' : 'Activity tracked. Keep it up!');
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to track habit');
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new Habit
  */
  openCreate(): void {
    this.editingId = null;
    this.formName = '';
    this.formDescription = '';
    this.formColor = 'red';
    this.formPeriod = 'daily';
    this.formTrackingMode = 'once';
    this.formTargetCount = 1;
    this.formPolarity = 'positive';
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
    this.formName = habit.name;
    this.formDescription = habit.description ?? '';
    this.formColor = habit.color;
    this.formPeriod = habit.period === 'weekly' ? 'weekly' : 'daily';
    this.formTrackingMode = habit.trackingMode === 'many_times' ? 'many_times' : 'once';
    this.formTargetCount = habit.targetCount ?? 1;
    this.formPolarity = habit.polarity === 'negative' ? 'negative' : 'positive';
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
      name: this.formName,
      description: this.formDescription,
      color: this.formColor,
      period: this.formPeriod,
      trackingMode: this.formTrackingMode,
      targetCount: Number(this.formTargetCount) || 1,
      polarity: this.formPolarity,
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
