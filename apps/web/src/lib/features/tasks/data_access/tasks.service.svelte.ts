import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { areasApiService } from '@features/areas/data_access/areas-api.service';
import { areasTransformService } from '@features/areas/data_access/areas-transform.service';
import type { AreaItem, WorkflowType } from '@features/areas/data_access/areas.model';
import { goalsApiService } from '@features/goals/data_access/goals-api.service';
import { goalsTransformService } from '@features/goals/data_access/goals-transform.service';
import type { GoalItem } from '@features/goals/data_access/goals.model';
import { todayIsoDate } from '@shared/formatters/date';
import { tasksApiService } from './tasks-api.service';
import { tasksTransformService } from './tasks-transform.service';
import {
  taskFormSchema,
  type DayTimelineData,
  type TaskItem,
  type TaskSubtaskItem
} from './tasks.model';

export class TasksService {
  items = $state<TaskItem[]>([]);
  logbookItems = $state<TaskItem[]>([]);
  areas = $state<AreaItem[]>([]);
  goals = $state<GoalItem[]>([]);
  selectedAreaId = $state('');
  selectedGoalId = $state('');
  expandedTaskId = $state<string | null>(null);
  quickViewTaskId = $state<string | null>(null);
  quickViewOpen = $state(false);
  subtasksByTask = $state<Record<string, TaskSubtaskItem[]>>({});
  newSubtaskTitle = $state('');
  quickAddTitle = $state('');
  laterCollapsed = $state(false);
  searchQuery = $state('');
  loading = $state(true);
  isSubmitting = $state(false);
  wipWarning = $state(false);
  wipLimit = $state(0);
  activeCount = $state(0);
  justCameUpCount = $state(0);
  dayPlan = $state<DayTimelineData | null>(null);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formAreaId = $state('');
  formGoalId = $state('');
  formTitle = $state('');
  formDescription = $state('');
  formStatus = $state('now');
  formMotivation = $state<'must' | 'should' | 'want' | ''>('');
  formQuadrant = $state<'do_now' | 'delegate' | 'do_later' | 'avoid' | ''>('');
  formPriority = $state(0);
  formEstimate = $state('');
  formProgress = $state(0);
  formPlannedDate = $state('');
  formRecurrence = $state('');
  formScheduledDate = $state('');

  currentArea = $derived(this.areas.find((area) => area.id === this.selectedAreaId) ?? null);
  currentWorkflow = $derived<WorkflowType>(this.currentArea?.workflow ?? 'now_later');
  areaGoals = $derived(this.goals.filter((goal) => goal.areaId === this.selectedAreaId));

  filteredTasks = $derived.by(() => {
    const q = this.searchQuery.trim().toLowerCase();
    return this.items.filter((task) => {
      if (this.selectedGoalId && task.goalId !== this.selectedGoalId) return false;
      if (q && !task.title.toLowerCase().includes(q) && !task.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  });

  workflowBuckets = $derived(
    tasksTransformService.groupByWorkflow(this.filteredTasks, this.currentWorkflow)
  );

  mostUrgentTaskId = $derived(this.filteredTasks[0]?.id ?? null);
  quickViewTask = $derived(
    [...this.items, ...this.logbookItems].find((task) => task.id === this.quickViewTaskId) ?? null
  );

  /**
  - @author arefin
  - @description Loads Areas, Goals, prioritized tasks, and today's calendar timeline
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const [rawAreas, rawGoals] = await Promise.all([
        areasApiService.list(),
        goalsApiService.list()
      ]);
      this.areas = rawAreas.map((item) => areasTransformService.fromApi(item));
      this.goals = rawGoals.map((item) => goalsTransformService.fromApi(item));
      if (!this.selectedAreaId && this.areas.length > 0) {
        this.selectedAreaId = this.areas[0].id;
      }
      await Promise.all([this.refreshTasks(), this.refreshDayPlan()]);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load tasks');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Refreshes prioritized tasks for the selected Area of Life
  */
  async refreshTasks(): Promise<void> {
    const result = await tasksApiService.listPrioritized(this.selectedAreaId || undefined);
    this.items = result.items.map((item) => tasksTransformService.fromApi(item));
    this.wipWarning = result.wipWarning;
    this.wipLimit = result.wipLimit;
    this.activeCount = result.activeCount;
    this.justCameUpCount = result.justCameUpCount;
  }

  /**
  - @author arefin
  - @description Loads completed tasks for the Logbook archive view
  */
  async loadLogbook(): Promise<void> {
    this.loading = true;
    try {
      if (this.areas.length === 0) {
        const rawAreas = await areasApiService.list();
        this.areas = rawAreas.map((item) => areasTransformService.fromApi(item));
      }
      const rows = await tasksApiService.listLogbook(this.selectedAreaId || undefined);
      this.logbookItems = rows.map((item) => tasksTransformService.fromApi(item));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load logbook');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Loads today's daily planner events, time blocks, and Next Habit card
  */
  async refreshDayPlan(): Promise<void> {
    try {
      this.dayPlan = await tasksApiService.getDayPlan(todayIsoDate());
    } catch {
      this.dayPlan = null;
    }
  }

  /**
  - @author arefin
  - @description Selects an Area of Life and reloads its prioritized tasks
  */
  async selectArea(areaId: string): Promise<void> {
    this.selectedAreaId = areaId;
    this.selectedGoalId = '';
    this.expandedTaskId = null;
    await this.refreshTasks();
  }

  /**
  - @author arefin
  - @description Switches the active Area's prioritization workflow non-destructively
  */
  async switchWorkflow(workflow: WorkflowType): Promise<void> {
    if (!this.selectedAreaId) return;
    try {
      await tasksApiService.switchWorkflow(this.selectedAreaId, workflow);
      this.areas = this.areas.map((area) =>
        area.id === this.selectedAreaId ? { ...area, workflow } : area
      );
      await this.refreshTasks();
      toast.success('Workflow updated');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to switch workflow');
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side Quick View sheet for any task and preloads its subtasks
  */
  async openQuickView(task: TaskItem): Promise<void> {
    this.quickViewTaskId = task.id;
    this.quickViewOpen = true;
    if (!this.subtasksByTask[task.id]) {
      const subtasks = await tasksApiService.listSubtasks(task.id).catch(() => []);
      this.subtasksByTask = { ...this.subtasksByTask, [task.id]: subtasks };
    }
  }

  /**
  - @author arefin
  - @description Expands or collapses a task card inline and loads its subtasks
  */
  async toggleExpand(taskId: string): Promise<void> {
    if (this.expandedTaskId === taskId) {
      this.expandedTaskId = null;
      return;
    }
    this.expandedTaskId = taskId;
    if (!this.subtasksByTask[taskId]) {
      const subtasks = await tasksApiService.listSubtasks(taskId).catch(() => []);
      this.subtasksByTask = { ...this.subtasksByTask, [taskId]: subtasks };
    }
  }

  /**
  - @author arefin
  - @description Adds a new subtask inside the currently expanded task
  */
  async addSubtask(taskId: string): Promise<void> {
    const title = this.newSubtaskTitle.trim();
    if (!title) return;
    const existing = this.subtasksByTask[taskId] ?? [];
    try {
      const created = await tasksApiService.createSubtask(taskId, title, existing.length);
      this.subtasksByTask = { ...this.subtasksByTask, [taskId]: [...existing, created] };
      this.newSubtaskTitle = '';
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to add subtask');
    }
  }

  /**
  - @author arefin
  - @description Removes a subtask from a task checklist and updates cached subtasks
  */
  async removeSubtask(taskId: string, id: string): Promise<void> {
    try {
      await tasksApiService.removeSubtask(id);
      this.subtasksByTask[taskId] = this.subtasksByTask[taskId].filter(item => item.id !== id);
    } catch {
      toast.error('Unable to remove subtask');
    }
  }

  /**
  - @author arefin
  - @description Toggles completion state of a subtask inside an expanded or quick-viewed task
  */
  async toggleSubtask(taskId: string, subtask: TaskSubtaskItem): Promise<void> {
    try {
      const updated = await tasksApiService.toggleSubtask(subtask.id, !subtask.isCompleted);
      const list = (this.subtasksByTask[taskId] ?? []).map((item) =>
        item.id === subtask.id ? updated : item
      );
      this.subtasksByTask = { ...this.subtasksByTask, [taskId]: list };
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to update subtask');
    }
  }

  /**
  - @author arefin
  - @description Quickly creates a new task in the default active section via inline input
  */
  async quickAddTask(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const title = this.quickAddTitle.trim();
    if (!title || !this.selectedAreaId) return;
    try {
      await tasksApiService.create(
        tasksTransformService.toCreatePayload(
          {
            areaId: this.selectedAreaId,
            goalId: this.selectedGoalId || null,
            title,
            description: '',
            status: 'now',
            motivation: null,
            eisenhowerQuadrant: null,
            plannedDate: null,
            priority: 0,
            estimateMinutes: null,
            progressPercent: 0,
            recurrenceRule: null,
            scheduledDate: null
          },
          this.items.length
        )
      );
      this.quickAddTitle = '';
      await this.refreshTasks();
      toast.success('Task added');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to add task');
    }
  }

  /**
  - @author arefin
  - @description Updates an inline task metadata field such as estimate, progress, or status
  */
  async updateInlineField(taskId: string, changes: Record<string, unknown>): Promise<void> {
    try {
      await tasksApiService.update(taskId, changes);
      await this.refreshTasks();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to update task');
    }
  }

  /**
  - @author arefin
  - @description Adjusts task priority up or down and re-sorts the list
  */
  async adjustPriority(task: TaskItem, delta: number): Promise<void> {
    const nextPriority = Math.max(-100, Math.min(100, task.priority + delta));
    try {
      await tasksApiService.update(task.id, { priority: nextPriority });
      await this.refreshTasks();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to adjust priority');
    }
  }

  /**
  - @author arefin
  - @description Moves a task to another workflow section status
  */
  async moveStatus(task: TaskItem, status: string): Promise<void> {
    try {
      await tasksApiService.update(task.id, { status });
      await this.refreshTasks();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to move task');
    }
  }

  /**
  - @author arefin
  - @description Surfaces scheduled future tasks whose target date is today or earlier
  */
  async surfaceDueTasks(): Promise<void> {
    try {
      const res = await tasksApiService.surfaceDue(todayIsoDate());
      await this.refreshTasks();
      toast.success(
        res.surfacedCount > 0
          ? `Surfaced ${res.surfacedCount} due task${res.surfacedCount === 1 ? '' : 's'}`
          : 'All due tasks are already active'
      );
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to surface due tasks');
    }
  }

  /**
  - @author arefin
  - @description Moves a task cleanly across Kanban columns, Eisenhower quadrants, or obligation buckets
  */
  async moveToBucket(task: TaskItem, bucketKey: string): Promise<void> {
    const workflow = this.currentWorkflow;
    const payload: Record<string, unknown> = {};
    if (workflow === 'eisenhower_matrix') {
      payload.eisenhowerQuadrant = bucketKey;
      payload.isImportant = bucketKey === 'do_now' || bucketKey === 'do_later';
      payload.isUrgent = bucketKey === 'do_now' || bucketKey === 'delegate';
    } else if (workflow === 'must_should_want') {
      if (bucketKey === 'later') {
        payload.status = 'later';
      } else {
        payload.status = task.status === 'later' ? 'now' : task.status;
        payload.motivation = bucketKey;
      }
    } else if (workflow === 'plan_your_days') {
      const today = todayIsoDate();
      const tomorrowDate = new Date();
      tomorrowDate.setDate(tomorrowDate.getDate() + 1);
      const tomorrow = tomorrowDate.toISOString().slice(0, 10);
      if (bucketKey === 'later') {
        payload.status = 'later';
      } else if (bucketKey === 'today') {
        payload.status = 'now';
        payload.plannedDate = today;
      } else if (bucketKey === 'tomorrow') {
        payload.status = 'now';
        payload.plannedDate = tomorrow;
      }
    } else {
      payload.status = bucketKey;
    }

    try {
      await tasksApiService.update(task.id, payload);
      await this.refreshTasks();
      toast.success('Task moved');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to move task');
    }
  }

  /**
  - @author arefin
  - @description Toggles pinned state on a task
  */
  async togglePin(task: TaskItem): Promise<void> {
    try {
      await tasksApiService.update(task.id, { isPinned: !task.isPinned });
      await this.refreshTasks();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to update pin');
    }
  }

  /**
  - @author arefin
  - @description Marks a task completed and moves it into the Logbook
  */
  async completeTask(taskId: string): Promise<void> {
    try {
      await tasksApiService.complete(taskId, true);
      this.items = this.items.filter((item) => item.id !== taskId);
      if (this.quickViewTaskId === taskId) {
        this.quickViewOpen = false;
      }
      toast.success('Task completed and archived to Logbook');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to complete task');
    }
  }

  /**
  - @author arefin
  - @description Reopens an archived Logbook task back into active workflow state
  */
  async reopenTask(taskId: string): Promise<void> {
    try {
      await tasksApiService.complete(taskId, false);
      this.logbookItems = this.logbookItems.filter((item) => item.id !== taskId);
      if (this.quickViewTaskId === taskId) {
        this.quickViewOpen = false;
      }
      toast.success('Task restored to active list');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to reopen task');
    }
  }

  /**
  - @author arefin
  - @description Duplicates an existing task in place
  */
  async duplicateTask(taskId: string): Promise<void> {
    try {
      await tasksApiService.duplicate(taskId);
      await this.refreshTasks();
      toast.success('Task duplicated');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to duplicate task');
    }
  }

  /**
  - @author arefin
  - @description Schedules a task onto today's calendar timeline
  */
  async timeBlockToday(task: TaskItem, startMinute = 540): Promise<void> {
    try {
      await tasksApiService.createTimeBlock(task, todayIsoDate(), startMinute);
      await this.refreshDayPlan();
      toast.success('Scheduled onto today timeline');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to schedule time block');
    }
  }

  /**
  - @author arefin
  - @description Completes or skips the Next Habit card inside the calendar drawer
  */
  async handleNextHabit(habitId: string, status: 'completed' | 'skipped'): Promise<void> {
    try {
      await tasksApiService.trackNextHabit(habitId, status, todayIsoDate());
      await this.refreshDayPlan();
      toast.success(status === 'completed' ? 'Activity tracked. Keep it up!' : 'Habit skipped for today');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to update habit');
    }
  }

  /**
  - @author arefin
  - @description Deletes a task permanently
  */
  async deleteTask(taskId: string): Promise<void> {
    try {
      await tasksApiService.remove(taskId);
      this.items = this.items.filter((item) => item.id !== taskId);
      toast.success('Task deleted');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete task');
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new task
  */
  openCreate(defaultStatus = 'now'): void {
    this.editingId = null;
    this.formAreaId = this.selectedAreaId || this.areas[0]?.id || '';
    this.formGoalId = this.selectedGoalId || '';
    this.formTitle = '';
    this.formDescription = '';
    this.formStatus = defaultStatus;
    this.formMotivation = '';
    this.formQuadrant = '';
    this.formPriority = 0;
    this.formEstimate = '';
    this.formProgress = 0;
    this.formPlannedDate = '';
    this.formRecurrence = '';
    this.formScheduledDate = '';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated with an existing task
  */
  openEdit(task: TaskItem): void {
    this.editingId = task.id;
    this.formAreaId = task.areaId;
    this.formGoalId = task.goalId ?? '';
    this.formTitle = task.title;
    this.formDescription = task.description;
    this.formStatus = task.status;
    this.formMotivation = (task.motivation as 'must' | 'should' | 'want' | '') ?? '';
    this.formQuadrant = (task.eisenhowerQuadrant as 'do_now' | 'delegate' | 'do_later' | 'avoid' | '') ?? '';
    this.formPriority = task.priority;
    this.formEstimate = task.estimateMinutes !== null ? String(task.estimateMinutes) : '';
    this.formProgress = task.progressPercent;
    this.formPlannedDate = task.plannedDate ?? '';
    this.formRecurrence = task.recurrenceRule ?? '';
    this.formScheduledDate = task.scheduledDate ?? '';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and submits the Task form sheet
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = taskFormSchema.safeParse({
      areaId: this.formAreaId,
      goalId: this.formGoalId || null,
      title: this.formTitle,
      description: this.formDescription,
      status: this.formStatus,
      motivation: this.formMotivation || null,
      eisenhowerQuadrant: this.formQuadrant || null,
      plannedDate: this.formPlannedDate || null,
      priority: Number(this.formPriority) || 0,
      estimateMinutes: this.formEstimate.trim() ? Number(this.formEstimate) : null,
      progressPercent: Number(this.formProgress) || 0,
      recurrenceRule: this.formRecurrence || null,
      scheduledDate: this.formScheduledDate || null
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid task fields');
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.editingId) {
        await tasksApiService.update(
          this.editingId,
          tasksTransformService.toUpdatePayload(parsed.data)
        );
        toast.success('Task updated');
      } else {
        await tasksApiService.create(
          tasksTransformService.toCreatePayload(parsed.data, this.items.length)
        );
        toast.success('Task created');
      }
      this.sheetOpen = false;
      await this.refreshTasks();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save task');
    } finally {
      this.isSubmitting = false;
    }
  }
}

export const [getTasksService, setTasksService] = createContext<TasksService>();
