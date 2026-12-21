<script lang="ts">
  import Calendar from '@lucide/svelte/icons/calendar';
  import Check from '@lucide/svelte/icons/check';
  import Pencil from '@lucide/svelte/icons/pencil';
  import type { AreaItem } from '@features/areas/data_access/areas.model';
  import { tasksApiService } from '@features/tasks/data_access/tasks-api.service';
  import { tasksTransformService } from '@features/tasks/data_access/tasks-transform.service';
  import type { TaskItem } from '@features/tasks/data_access/tasks.model';
  import { ProgressRing } from '@shared/charts';
  import DetailSheet from '@shared/components/DetailSheet.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { dotColor } from '@shared/formatters/colors';
  import { formatShortDate } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import { Progress } from '@shared/ui/progress';
  import type { GoalItem } from '../data_access/goals.model';

  let {
    open = $bindable(false),
    goal,
    areas = [],
    onEdit,
    onProgressChanged
  }: {
    open?: boolean;
    goal: GoalItem | null;
    areas?: AreaItem[];
    onEdit?: (goal: GoalItem) => void;
    onProgressChanged?: () => void | Promise<void>;
  } = $props();

  let linkedTasks = $state<TaskItem[]>([]);
  let loadingTasks = $state(false);

  const area = $derived(goal ? areas.find((a) => a.id === goal.areaId) ?? null : null);

  $effect(() => {
    const activeGoal = open && goal ? goal : null;
    if (!activeGoal) {
      linkedTasks = [];
      return;
    }
    loadingTasks = true;
    tasksApiService
      .listPrioritized(activeGoal.areaId)
      .then((res) => {
        linkedTasks = res.items
          .map((row) => tasksTransformService.fromApi(row))
          .filter((item) => item.goalId === activeGoal.id);
      })
      .catch(() => {
        linkedTasks = [];
      })
      .finally(() => {
        loadingTasks = false;
      });
  });

  /**
  - @author arefin
  - @description Completes a task linked to the inspected goal and refreshes goal telemetry
  */
  async function completeLinkedTask(taskId: string): Promise<void> {
    await tasksApiService.complete(taskId, true);
    linkedTasks = linkedTasks.filter((t) => t.id !== taskId);
    await onProgressChanged?.();
  }
</script>

<DetailSheet
  bind:open
  title={goal?.title ?? 'Goal Details'}
  description={area ? `Goal inside ${area.name}` : 'Outcome milestone & linked tasks'}
>
  {#snippet headerBadge()}
    {#if goal}
      <Badge variant={goal.status === 'completed' ? 'success' : 'secondary'} class="capitalize">
        {goal.status}
      </Badge>
    {/if}
  {/snippet}

  {#if goal}
    <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-background/50 p-4">
      <div class="min-w-0 flex-1 space-y-2">
        <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {#if area}
            <span class="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span class="size-2.5 rounded-full {dotColor(area.color)}"></span>
              {area.name}
            </span>
          {/if}
          {#if goal.dueDate}
            <span class="inline-flex items-center gap-1">
              <Calendar class="size-3.5" />
              Due {formatShortDate(goal.dueDate)}
            </span>
          {/if}
        </div>
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs text-muted-foreground">
            <span>{goal.completedTasks} / {goal.totalTasks} tasks completed</span>
            <span class="font-semibold text-foreground">{goal.progressPercent}%</span>
          </div>
          <Progress value={goal.progressPercent} />
        </div>
      </div>
      <ProgressRing value={goal.progressPercent} size={68} strokeWidth={6} />
    </div>

    <div class="space-y-2 rounded-xl border border-border/70 bg-background/50 p-4">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Project Brief</p>
      {#if goal.description}
        <RichTextPreview content={goal.description} class="text-sm" />
      {:else}
        <p class="text-xs italic text-muted-foreground">No project brief written yet.</p>
      {/if}
    </div>

    <div class="space-y-2.5 rounded-xl border border-border/70 bg-background/50 p-4">
      <div class="flex items-center justify-between">
        <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Active Linked Tasks ({linkedTasks.length})
        </p>
        <a href="/tasks" class="text-xs font-medium text-primary hover:underline">Manage on Board</a>
      </div>
      {#if loadingTasks}
        <p class="py-3 text-xs text-muted-foreground">Loading linked tasks...</p>
      {:else if linkedTasks.length === 0}
        <p class="py-2 text-xs text-muted-foreground">No open tasks linked to this goal.</p>
      {:else}
        <div class="space-y-1.5">
          {#each linkedTasks as task (task.id)}
            <div class="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-3 py-2 text-xs">
              <div class="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onclick={() => completeLinkedTask(task.id)}
                  class="flex size-4 shrink-0 items-center justify-center rounded border border-input text-transparent hover:border-primary hover:text-primary"
                  aria-label={`Complete ${task.title}`}
                >
                  <Check class="size-3" />
                </button>
                <span class="truncate font-medium text-foreground">{task.title}</span>
              </div>
              <Badge variant="outline" class="shrink-0 text-[10px] capitalize">{task.status}</Badge>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  {#snippet footer()}
    <Button type="button" variant="outline" class="min-h-10" onclick={() => (open = false)}>Close</Button>
    {#if goal && onEdit}
      <Button
        type="button"
        class="min-h-10"
        onclick={() => {
          const target = goal;
          open = false;
          onEdit(target);
        }}
      >
        <Pencil class="size-4" />
        Edit Goal
      </Button>
    {/if}
  {/snippet}
</DetailSheet>
