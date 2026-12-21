import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { areasApiService } from '@features/areas/data_access/areas-api.service';
import { areasTransformService } from '@features/areas/data_access/areas-transform.service';
import type { AreaItem } from '@features/areas/data_access/areas.model';
import { goalsApiService } from './goals-api.service';
import { goalsTransformService } from './goals-transform.service';
import { goalFormSchema, type GoalItem } from './goals.model';

export class GoalsService {
  items = $state<GoalItem[]>([]);
  areas = $state<AreaItem[]>([]);
  selectedAreaId = $state('');
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formAreaId = $state('');
  formTitle = $state('');
  formDescription = $state('');
  formDueDate = $state('');
  formColor = $state('blue');
  formStatus = $state<GoalItem['status']>('active');

  filteredItems = $derived(
    this.selectedAreaId
      ? this.items.filter((item) => item.areaId === this.selectedAreaId)
      : this.items
  );

  /**
  - @author arefin
  - @description Loads Areas and Goals along with live task completion progress
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const [rawAreas, rawGoals] = await Promise.all([
        areasApiService.list(),
        goalsApiService.list()
      ]);
      this.areas = rawAreas.map((area) => areasTransformService.fromApi(area));
      const progressEntries = await Promise.all(
        rawGoals.map(async (goal) => {
          const progress = await goalsApiService.getProgress(goal.id).catch(() => undefined);
          return [goal.id, progress] as const;
        })
      );
      const progressMap = new Map(progressEntries);
      this.items = rawGoals.map((goal) =>
        goalsTransformService.fromApi(goal, progressMap.get(goal.id))
      );
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load goals');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new Goal
  */
  openCreate(): void {
    this.editingId = null;
    this.formAreaId = this.selectedAreaId || this.areas[0]?.id || '';
    this.formTitle = '';
    this.formDescription = '';
    this.formDueDate = '';
    this.formColor = 'blue';
    this.formStatus = 'active';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to edit an existing Goal
  */
  openEdit(goal: GoalItem): void {
    this.editingId = goal.id;
    this.formAreaId = goal.areaId;
    this.formTitle = goal.title;
    this.formDescription = goal.description;
    this.formDueDate = goal.dueDate ?? '';
    this.formColor = goal.color;
    this.formStatus = goal.status;
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and submits the Goal form while preserving task completion telemetry
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = goalFormSchema.safeParse({
      areaId: this.formAreaId,
      title: this.formTitle,
      description: this.formDescription,
      dueDate: this.formDueDate,
      color: this.formColor,
      status: this.formStatus
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid goal fields');
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.editingId) {
        const existing = this.items.find((item) => item.id === this.editingId);
        const [updated, liveProgress] = await Promise.all([
          goalsApiService.update(
            this.editingId,
            goalsTransformService.toUpdatePayload(parsed.data)
          ),
          goalsApiService.getProgress(this.editingId).catch(() => undefined)
        ]);
        const progress =
          liveProgress ??
          (existing
            ? {
                totalTasks: existing.totalTasks,
                completedTasks: existing.completedTasks,
                progressPercent: existing.progressPercent
              }
            : undefined);
        const mapped = goalsTransformService.fromApi(updated, progress);
        this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
        toast.success('Goal updated');
      } else {
        const created = await goalsApiService.create(
          goalsTransformService.toCreatePayload(parsed.data, this.items.length)
        );
        this.items = [...this.items, goalsTransformService.fromApi(created)];
        toast.success('Goal created');
      }
      this.sheetOpen = false;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save goal');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Deletes a Goal while preserving or removing linked tasks
  */
  async deleteGoal(id: string, deleteTasks: boolean): Promise<void> {
    try {
      await goalsApiService.safeDelete(id, deleteTasks);
      this.items = this.items.filter((item) => item.id !== id);
      toast.success('Goal deleted');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete goal');
    }
  }
}

export const [getGoalsService, setGoalsService] = createContext<GoalsService>();
