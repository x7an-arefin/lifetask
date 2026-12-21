<script lang="ts">
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
  import Check from '@lucide/svelte/icons/check';
  import Clock from '@lucide/svelte/icons/clock';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import Timer from '@lucide/svelte/icons/timer';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import type { AreaItem } from '@features/areas/data_access/areas.model';
  import type { GoalItem } from '@features/goals/data_access/goals.model';
  import DetailSheet from '@shared/components/DetailSheet.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { dotColor } from '@shared/formatters/colors';
  import { formatDaysAgo, formatShortDate } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { Progress } from '@shared/ui/progress';
  import type { TaskItem, TaskSubtaskItem } from '../data_access/tasks.model';

  let {
    open = $bindable(false),
    task,
    areas = [],
    goals = [],
    subtasks = [],
    onEdit,
    onComplete,
    onReopen,
    onDelete,
    onStartFocus,
    onTimeBlock,
    onTogglePin,
    onToggleSubtask,
    onAddSubtask,
    onRemoveSubtask
  }: {
    open?: boolean;
    task: TaskItem | null;
    areas?: AreaItem[];
    goals?: GoalItem[];
    subtasks?: TaskSubtaskItem[];
    onEdit?: (task: TaskItem) => void;
    onComplete?: (taskId: string) => void | Promise<void>;
    onReopen?: (taskId: string) => void | Promise<void>;
    onDelete?: (taskId: string) => void | Promise<void>;
    onStartFocus?: (task: TaskItem) => void;
    onTimeBlock?: (task: TaskItem) => void | Promise<void>;
    onTogglePin?: (task: TaskItem) => void | Promise<void>;
    onToggleSubtask?: (taskId: string, subtask: TaskSubtaskItem) => void | Promise<void>;
    onAddSubtask?: (taskId: string, title: string) => void | Promise<void>;
    onRemoveSubtask?: (taskId: string, subtaskId: string) => void | Promise<void>;
  } = $props();

  let draftSubtask = $state('');

  const area = $derived(task ? areas.find((a) => a.id === task.areaId) ?? null : null);
  const goal = $derived(task?.goalId ? goals.find((g) => g.id === task.goalId) ?? null : null);

  /**
  - @author arefin
  - @description Submits a new checklist subtask directly inside the Quick View drawer
  */
  async function handleAddSubtask(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const title = draftSubtask.trim();
    if (!task || !title || !onAddSubtask) return;
    draftSubtask = '';
    await onAddSubtask(task.id, title);
  }
</script>

<DetailSheet
  bind:open
  title={task?.title ?? 'Task Details'}
  description={area ? `${area.name}${goal ? ` · ${goal.title}` : ''}` : 'Quick View & Actions'}
>
  {#snippet headerBadge()}
    {#if task}
      <Badge variant={task.isCompleted ? 'success' : 'secondary'} class="capitalize">
        {task.status.replaceAll('_', ' ')}
      </Badge>
      {#if task.isPinned}
        <Badge variant="default">Pinned</Badge>
      {/if}
    {/if}
  {/snippet}

  {#if task}
    {#if onStartFocus || onTimeBlock || onTogglePin}
      <div class="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-background/50 p-3">
        {#if onStartFocus && !task.isCompleted}
          <Button size="sm" variant="secondary" onclick={() => onStartFocus(task)}>
            <Timer class="size-3.5" />
            Start Focus
          </Button>
        {/if}
        {#if onTimeBlock && !task.isCompleted}
          <Button size="sm" variant="outline" onclick={() => onTimeBlock(task)}>
            <CalendarPlus class="size-3.5" />
            Time Block Today
          </Button>
        {/if}
        {#if onTogglePin && !task.isCompleted}
          <Button size="sm" variant="outline" onclick={() => onTogglePin(task)}>
            <Pin class="size-3.5 {task.isPinned ? 'text-primary' : ''}" />
            {task.isPinned ? 'Unpin' : 'Pin'}
          </Button>
        {/if}
      </div>
    {/if}

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-xl border border-border/70 bg-background/50 p-3">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Area</p>
        <p class="mt-1 flex items-center gap-1.5 text-xs font-medium text-foreground">
          {#if area}
            <span class="size-2 rounded-full {dotColor(area.color)}"></span>
          {/if}
          <span class="truncate">{area?.name ?? 'Workspace'}</span>
        </p>
      </div>
      <div class="rounded-xl border border-border/70 bg-background/50 p-3">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Estimate</p>
        <p class="mt-1 flex items-center gap-1 text-xs font-medium text-foreground">
          <Clock class="size-3.5 text-primary" />
          {task.estimateMinutes ? `${task.estimateMinutes} min` : 'Unset'}
        </p>
      </div>
      <div class="rounded-xl border border-border/70 bg-background/50 p-3">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Planned</p>
        <p class="mt-1 flex items-center gap-1 text-xs font-medium text-foreground">
          <CalendarDays class="size-3.5 text-muted-foreground" />
          {task.plannedDate ? formatShortDate(task.plannedDate) : 'Flexible'}
        </p>
      </div>
      <div class="rounded-xl border border-border/70 bg-background/50 p-3">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {task.isCompleted ? 'Completed' : 'Priority'}
        </p>
        <p class="mt-1 text-xs font-medium text-foreground">
          {task.isCompleted ? formatDaysAgo(task.completedAt) : `${task.priority} pts`}
        </p>
      </div>
    </div>

    {#if task.progressPercent > 0}
      <div class="space-y-1.5 rounded-xl border border-border/70 bg-background/50 p-4">
        <div class="flex items-center justify-between text-xs">
          <span class="font-medium text-muted-foreground">Progress</span>
          <span class="font-semibold tabular-nums text-foreground">{task.progressPercent}%</span>
        </div>
        <Progress value={task.progressPercent} class="h-2" />
      </div>
    {/if}

    <div class="space-y-2 rounded-xl border border-border/70 bg-background/50 p-4">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Notes & Context</p>
      {#if task.description}
        <RichTextPreview content={task.description} class="text-sm" />
      {:else}
        <p class="text-xs italic text-muted-foreground">No additional Markdown description yet.</p>
      {/if}

      {#if task.extractedLinks.length > 0}
        <div class="flex flex-wrap gap-1.5 border-t border-border/50 pt-3">
          {#each task.extractedLinks as link (link)}
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-[11px] text-primary hover:bg-accent"
            >
              <ExternalLink class="size-3" />
              <span class="max-w-56 truncate">{link}</span>
            </a>
          {/each}
        </div>
      {/if}
    </div>

    {#if onToggleSubtask || onAddSubtask || subtasks.length > 0}
      <div class="space-y-3 rounded-xl border border-border/70 bg-background/50 p-4">
        <div class="flex items-center justify-between">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Subtasks</p>
          <Badge variant="outline">{subtasks.filter((s) => s.isCompleted).length}/{subtasks.length}</Badge>
        </div>

        {#if subtasks.length > 0}
          <div class="space-y-1.5">
            {#each subtasks as sub (sub.id)}
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!onToggleSubtask}
                  onclick={() => onToggleSubtask?.(task.id, sub)}
                  class="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-accent/60"
                >
                  <span
                    class="flex size-4 shrink-0 items-center justify-center rounded border {sub.isCompleted
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input'}"
                  >
                    {#if sub.isCompleted}
                      <Check class="size-3" />
                    {/if}
                  </span>
                  <span class={sub.isCompleted ? 'line-through text-muted-foreground' : 'text-foreground'}>
                    {sub.title}
                  </span>
                </button>
                {#if onRemoveSubtask}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove subtask"
                    onclick={() => onRemoveSubtask(task.id, sub.id)}
                  >
                    <Trash2 class="size-3.5 text-muted-foreground hover:text-destructive" />
                  </Button>
                {/if}
              </div>
            {/each}
          </div>
        {/if}

        {#if onAddSubtask && !task.isCompleted}
          <form onsubmit={handleAddSubtask} class="flex items-center gap-2">
            <Input bind:value={draftSubtask} placeholder="Add a quick step..." size="sm" class="text-xs" />
            <Button type="submit" size="sm" variant="secondary" disabled={!draftSubtask.trim()}>
              <Plus class="size-3.5" />
              Add
            </Button>
          </form>
        {/if}
      </div>
    {/if}
  {/if}

  {#snippet footer()}
    <div class="flex w-full flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        {#if task && onDelete}
          <Button
            type="button"
            variant="ghost"
            class="min-h-10 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onclick={() => {
              const id = task.id;
              open = false;
              onDelete(id);
            }}
          >
            <Trash2 class="size-4" />
            Delete
          </Button>
        {/if}
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" class="min-h-10" onclick={() => (open = false)}>
          Close
        </Button>
        {#if task && onEdit && !task.isCompleted}
          <Button
            type="button"
            variant="secondary"
            class="min-h-10"
            onclick={() => {
              const selected = task;
              open = false;
              onEdit(selected);
            }}
          >
            <Pencil class="size-4" />
            Edit Task
          </Button>
        {/if}
        {#if task && !task.isCompleted && onComplete}
          <Button type="button" class="min-h-10" onclick={() => onComplete(task.id)}>
            <Check class="size-4" />
            Complete Task
          </Button>
        {:else if task && task.isCompleted && onReopen}
          <Button type="button" class="min-h-10" onclick={() => onReopen(task.id)}>
            <RotateCcw class="size-4" />
            Reopen Task
          </Button>
        {/if}
      </div>
    </div>
  {/snippet}
</DetailSheet>
