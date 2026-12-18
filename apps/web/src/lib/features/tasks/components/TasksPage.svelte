<script lang="ts">
  import { onMount } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import CheckSquare from '@lucide/svelte/icons/check-square';
  import Check from '@lucide/svelte/icons/check';
  import Timer from '@lucide/svelte/icons/timer';
  import Pin from '@lucide/svelte/icons/pin';
  import Copy from '@lucide/svelte/icons/copy';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Pencil from '@lucide/svelte/icons/pencil';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Clock from '@lucide/svelte/icons/clock';
  import Flame from '@lucide/svelte/icons/flame';
  import CornerUpRight from '@lucide/svelte/icons/corner-up-right';
  import Search from '@lucide/svelte/icons/search';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Badge } from '@shared/ui/badge';
  import { Input } from '@shared/ui/input';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { formatMinutesToClock } from '@shared/formatters/date';
  import { WORKFLOW_OPTIONS, type WorkflowType } from '@features/areas';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { TasksService, setTasksService } from '../data_access/tasks.service.svelte';
  import TaskFormSheet from './TaskFormSheet.svelte';

  const workspace = getWorkspaceService();
  const service = setTasksService(new TasksService());
  const nowMinutes = $derived.by(() => {
    const d = new Date(workspace.currentTime);
    return d.getHours() * 60 + d.getMinutes();
  });

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="FOCUS & EXECUTION"
  title={service.currentArea?.name ?? 'Tasks'}
  description="Age + Priority self-organizing execution with non-destructive workflow switching."
>
  {#snippet actions()}
    <div class="relative w-full sm:w-52">
      <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input bind:value={service.searchQuery} placeholder="Filter tasks..." class="pl-9" />
    </div>

    {#if service.currentArea}
      <select
        value={service.currentWorkflow}
        onchange={(event) => service.switchWorkflow(event.currentTarget.value as WorkflowType)}
        class="h-10 rounded-lg border border-input bg-card px-3 text-xs font-semibold uppercase tracking-wide text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Switch prioritization workflow"
      >
        {#each WORKFLOW_OPTIONS as option}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
    {/if}

    <Button
      variant={workspace.rightCalendarOpen ? 'default' : 'outline'}
      onclick={() => (workspace.rightCalendarOpen = !workspace.rightCalendarOpen)}
      aria-label="Timeline"
    >
      <CalendarDays class="size-4" />
      <span class="hidden sm:inline">Timeline</span>
    </Button>

    <Button onclick={() => service.openCreate('now')} disabled={service.areas.length === 0}>
      <Plus class="size-4" />
      New Task
    </Button>
  {/snippet}
</PageHeader>

{#if service.areas.length > 0}
  <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
    <div class="flex flex-wrap items-center gap-1.5">
      {#each service.areas as area (area.id)}
        <button
          type="button"
          onclick={() => service.selectArea(area.id)}
          class="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors {service.selectedAreaId === area.id
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground'}"
        >
          {area.name}
        </button>
      {/each}
    </div>

    {#if service.areaGoals.length > 0}
      <select
        bind:value={service.selectedGoalId}
        class="h-8 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Filter by goal"
      >
        <option value="">All goals</option>
        {#each service.areaGoals as goal (goal.id)}
          <option value={goal.id}>{goal.title}</option>
        {/each}
      </select>
    {/if}
  </div>
{/if}

{#if service.wipWarning}
  <div class="mb-5 flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
    <AlertTriangle class="size-4 shrink-0" />
    <span>
      WIP Limit reached: {service.activeCount} active tasks (limit {service.wipLimit}). Finish current items before starting new work.
    </span>
  </div>
{/if}

<div class="flex flex-col gap-6 xl:flex-row">
  <div class="min-w-0 flex-1">
    {#if service.loading}
      <SkeletonGrid variant="list" count={6} />
    {:else if service.areas.length === 0}
      <EmptyState
        icon={CheckSquare}
        title="Create an Area of Life first"
        description="Tasks live inside Areas of Life such as Personal Life or Work."
      >
        {#snippet action()}
          <a href="/areas" class="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            Go to Areas
          </a>
        {/snippet}
      </EmptyState>
    {:else if service.filteredTasks.length === 0}
      <EmptyState
        icon={CheckSquare}
        title="Your list is clear"
        description="Capture a task without rigid due dates and let Age + Priority surface what matters next."
      >
        {#snippet action()}
          <Button onclick={() => service.openCreate('now')}>
            <Plus class="size-4" />
            Add First Task
          </Button>
        {/snippet}
      </EmptyState>
    {:else}
      <form onsubmit={(event) => service.quickAddTask(event)} class="mb-5 flex items-center gap-2">
        <Input
          bind:value={service.quickAddTitle}
          placeholder="Quick capture a task into Now and press Enter..."
          class="bg-card"
        />
        <Button type="submit" variant="secondary" disabled={!service.quickAddTitle.trim()}>
          <Plus class="size-4" />
          Add
        </Button>
      </form>

      <div class="flex flex-col gap-6">
        {#each service.workflowBuckets as bucket (bucket.key)}
          {@const isLater = bucket.key === 'later'}
          <section class="flex flex-col gap-2.5">
            <div class="flex items-center justify-between">
              <button
                type="button"
                onclick={() => {
                  if (isLater) service.laterCollapsed = !service.laterCollapsed;
                }}
                class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
              >
                {#if isLater}
                  {#if service.laterCollapsed}
                    <ChevronRight class="size-3.5" />
                  {:else}
                    <ChevronDown class="size-3.5" />
                  {/if}
                {/if}
                <span>{bucket.label}</span>
                <Badge variant="outline">{bucket.tasks.length}</Badge>
              </button>
              <button
                type="button"
                onclick={() => service.openCreate(bucket.key === 'active' ? 'now' : bucket.key)}
                class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Plus class="size-3.5" />
                Add
              </button>
            </div>

            {#if !(isLater && service.laterCollapsed)}
              {#if bucket.tasks.length === 0}
                <div class="rounded-xl border border-dashed border-border/60 px-4 py-3 text-xs text-muted-foreground">
                  No tasks in {bucket.label}
                </div>
              {:else}
                <div class="flex flex-col gap-2">
                  {#each bucket.tasks as task (task.id)}
                    {@const expanded = service.expandedTaskId === task.id}
                    {@const isNextUrgent = task.id === service.mostUrgentTaskId}
                    {@const subtasks = service.subtasksByTask[task.id] ?? []}
                    <div
                      class="rounded-xl border transition-colors {expanded
                        ? 'border-primary/50 bg-card shadow-md'
                        : 'border-border bg-card/80 hover:border-border/90 hover:bg-card'}"
                    >
                      <div class="flex items-center gap-3 px-4 py-3">
                        <button
                          type="button"
                          onclick={() => service.completeTask(task.id)}
                          class="flex size-5 shrink-0 items-center justify-center rounded-md border border-input bg-background text-transparent transition-colors hover:border-primary hover:text-primary"
                          aria-label="Complete task"
                        >
                          <Check class="size-3.5" />
                        </button>

                        <button
                          type="button"
                          onclick={() => service.toggleExpand(task.id)}
                          class="min-w-0 flex-1 text-left"
                        >
                          <span class="block truncate text-sm {isNextUrgent ? 'font-bold text-foreground' : 'font-medium text-foreground'}">
                            {task.title}
                          </span>
                        </button>

                        <div class="flex shrink-0 items-center gap-1.5">
                          {#if task.isPinned}
                            <Badge variant="default">Pinned</Badge>
                          {/if}
                          {#if task.estimateMinutes}
                            <Badge variant="secondary">{task.estimateMinutes}m</Badge>
                          {/if}
                          {#if task.progressPercent > 0}
                            <Badge variant="outline">{task.progressPercent}%</Badge>
                          {/if}
                          {#if task.status === 'later'}
                            <button
                              type="button"
                              onclick={() => service.moveStatus(task, 'now')}
                              class="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                              title="Promote to Now"
                            >
                              <CornerUpRight class="size-3.5" />
                            </button>
                          {/if}
                        </div>
                      </div>

                      {#if expanded}
                        <div class="border-t border-border/70 px-4 py-4">
                          {#if task.description}
                            <p class="mb-4 whitespace-pre-wrap text-sm text-muted-foreground">{task.description}</p>
                          {/if}

                          <div class="mb-4 space-y-2">
                            <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Subtasks</p>
                            {#each subtasks as sub (sub.id)}
                              <div class="flex items-center">
                              <button
                                type="button"
                                onclick={() => service.toggleSubtask(task.id, sub)}
                                class="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-accent/60"
                              >
                                <span
                                  class="flex size-4 items-center justify-center rounded border {sub.isCompleted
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
                              <Button variant="ghost" size="sm" aria-label="Delete subtask" onclick={() => service.removeSubtask(task.id, sub.id)}>
                                <Trash2 class="size-3.5" />
                              </Button>
                              </div>
                            {/each}
                            <form
                              onsubmit={(event) => {
                                event.preventDefault();
                                service.addSubtask(task.id);
                              }}
                              class="flex items-center gap-2 pt-1"
                            >
                              <Input
                                bind:value={service.newSubtaskTitle}
                                placeholder="Add a subtask..."
                                class="h-8 text-xs"
                              />
                              <Button type="submit" size="sm" variant="secondary">Add</Button>
                            </form>
                          </div>

                          <div class="mb-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                            <select
                              value={task.status}
                              onchange={(event) => service.updateInlineField(task.id, { status: event.currentTarget.value })}
                              class="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground"
                              aria-label="Task status"
                            >
                              <option value="now">Now</option>
                              <option value="later">Later</option>
                              <option value="next">Next</option>
                              <option value="started">Started</option>
                              <option value="waiting">Waiting</option>
                            </select>

                            <select
                              value={task.estimateMinutes ?? ''}
                              onchange={(event) => {
                                const val = event.currentTarget.value;
                                service.updateInlineField(task.id, { estimateMinutes: val ? Number(val) : null });
                              }}
                              class="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground"
                              aria-label="Time estimate"
                            >
                              <option value="">No estimate</option>
                              <option value="10">10 min</option>
                              <option value="25">25 min</option>
                              <option value="45">45 min</option>
                              <option value="60">60 min</option>
                            </select>

                            <select
                              value={task.progressPercent}
                              onchange={(event) => service.updateInlineField(task.id, { progressPercent: Number(event.currentTarget.value) })}
                              class="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground"
                              aria-label="Task progress"
                            >
                              <option value={0}>No progress</option>
                              <option value={20}>20% done</option>
                              <option value={50}>50% done</option>
                              <option value={80}>80% done</option>
                              <option value={100}>100% done</option>
                            </select>
                          </div>

                          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div class="flex flex-wrap items-center gap-1.5">
                              <Button size="sm" variant="secondary" onclick={() => workspace.startFocus(task.id, task.estimateMinutes ?? 25)}>
                                <Timer class="size-3.5" />
                                Focus
                              </Button>
                              <Button size="sm" variant="outline" onclick={() => service.timeBlockToday(task)}>
                                <CalendarPlus class="size-3.5" />
                                Time Block
                              </Button>
                              <Button size="sm" variant="ghost" onclick={() => service.adjustPriority(task, 10)} title="Increase priority">
                                <ArrowUp class="size-3.5" />
                              </Button>
                              <Button size="sm" variant="ghost" onclick={() => service.adjustPriority(task, -10)} title="Decrease priority">
                                <ArrowDown class="size-3.5" />
                              </Button>
                            </div>

                            <div class="flex items-center gap-1">
                              <Button size="sm" variant="ghost" onclick={() => service.togglePin(task)} title="Pin task">
                                <Pin class="size-3.5 {task.isPinned ? 'text-primary' : ''}" />
                              </Button>
                              <Button size="sm" variant="ghost" onclick={() => service.duplicateTask(task.id)} title="Duplicate task">
                                <Copy class="size-3.5" />
                              </Button>
                              <Button size="sm" variant="ghost" onclick={() => service.openEdit(task)} title="Edit task">
                                <Pencil class="size-3.5" />
                              </Button>
                              <Button size="sm" variant="ghost" onclick={() => service.deleteTask(task.id)} title="Delete task">
                                <Trash2 class="size-3.5 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      {/if}
                    </div>
                  {/each}
                </div>
              {/if}
            {/if}
          </section>
        {/each}
      </div>
    {/if}
  </div>

  {#if workspace.rightCalendarOpen}
    <aside class="w-full shrink-0 xl:w-88">
      <Card.Root class="sticky top-16">
        <Card.Header class="border-b border-border/70 pb-4">
          <div class="flex items-center justify-between">
            <Card.Title>Today's Timeline</Card.Title>
            <a href="/calendar" class="text-xs font-medium text-primary hover:underline">Full Calendar</a>
          </div>
        </Card.Header>
        <Card.Content class="flex flex-col gap-4 pt-4">
          {#if service.dayPlan}
            {#if service.dayPlan.events.length === 0 && service.dayPlan.timeBlocks.length === 0}
              <p class="py-4 text-center text-xs text-muted-foreground">
                No time blocks scheduled yet. Click "Time Block" on any task to plan your day.
              </p>
            {:else}
              <div class="flex items-center gap-2 text-[11px] font-medium text-destructive">
                <span class="size-2 rounded-full bg-destructive"></span>
                <span>Now: {formatMinutesToClock(nowMinutes)}</span>
                <span class="h-px flex-1 bg-destructive/40"></span>
              </div>
              <div class="flex flex-col gap-2">
                {#each service.dayPlan.events as evt (evt.id)}
                  <div class="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs">
                    <span class="truncate font-medium text-foreground">{evt.title}</span>
                    <span class="shrink-0 text-muted-foreground">{formatMinutesToClock(evt.startMinute)}</span>
                  </div>
                {/each}
                {#each service.dayPlan.timeBlocks as block (block.id)}
                  <div class="flex items-center justify-between rounded-lg border border-primary/35 bg-primary/15 px-3 py-2 text-xs">
                    <span class="truncate font-medium text-foreground">{block.title}</span>
                    <span class="inline-flex shrink-0 items-center gap-1 text-primary">
                      <Clock class="size-3" />
                      {formatMinutesToClock(block.startMinute)}
                    </span>
                  </div>
                {/each}
              </div>
            {/if}

            {#if service.dayPlan.nextHabit}
              {@const habit = service.dayPlan.nextHabit}
              <div class="rounded-xl border border-border bg-muted/40 p-3.5">
                <div class="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <Flame class="size-3.5 text-primary" />
                  Next Habit
                </div>
                <p class="text-sm font-semibold text-foreground">{habit.name}</p>
                <div class="mt-3 flex items-center gap-2">
                  <Button size="sm" class="flex-1" onclick={() => service.handleNextHabit(habit.id, 'completed')}>
                    Complete
                  </Button>
                  <Button size="sm" variant="outline" onclick={() => service.handleNextHabit(habit.id, 'skipped')}>
                    Skip
                  </Button>
                </div>
              </div>
            {/if}
          {:else}
            <p class="py-4 text-center text-xs text-muted-foreground">Timeline unavailable.</p>
          {/if}
        </Card.Content>
      </Card.Root>
    </aside>
  {/if}
</div>

<TaskFormSheet />
