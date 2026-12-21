<script lang="ts">
  import { onMount } from 'svelte';
  import { AnimatePresence, LayoutGroup, MotionButton, MotionDiv } from '@humanspeak/svelte-motion';
  import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
  import Check from '@lucide/svelte/icons/check';
  import CheckSquare from '@lucide/svelte/icons/check-square';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Clock from '@lucide/svelte/icons/clock';
  import Copy from '@lucide/svelte/icons/copy';
  import CornerUpRight from '@lucide/svelte/icons/corner-up-right';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Eye from '@lucide/svelte/icons/eye';
  import Flame from '@lucide/svelte/icons/flame';
  import Kanban from '@lucide/svelte/icons/kanban';
  import List from '@lucide/svelte/icons/list';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Timer from '@lucide/svelte/icons/timer';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { WORKFLOW_OPTIONS, type WorkflowType } from '@features/areas';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { dotColor } from '@shared/formatters/colors';
  import { formatMinutesToClock } from '@shared/formatters/date';
  import { EASE, SPRINGS } from '@shared/motion';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { Input } from '@shared/ui/input';
  import { Progress } from '@shared/ui/progress';
  import { Slider } from '@shared/ui/slider';
  import * as ToggleGroup from '@shared/ui/toggle-group';
  import { TasksService, setTasksService } from '../data_access/tasks.service.svelte';
  import EisenhowerMatrix from './EisenhowerMatrix.svelte';
  import KanbanBoard from './KanbanBoard.svelte';
  import TaskFormSheet from './TaskFormSheet.svelte';
  import TaskQuickViewSheet from './TaskQuickViewSheet.svelte';

  const workspace = getWorkspaceService();
  const service = setTasksService(new TasksService());

  let layoutPreference = $state<'auto' | 'list' | 'board'>('auto');

  const nowMinutes = $derived.by(() => {
    const d = new Date(workspace.currentTime);
    return d.getHours() * 60 + d.getMinutes();
  });

  const workflowOptions = WORKFLOW_OPTIONS.map((opt) => ({
    value: opt.value,
    label: opt.label,
    description: opt.description
  }));

  const goalOptions = $derived([
    { value: '', label: 'All goals' },
    ...service.areaGoals.map((goal) => ({ value: goal.id, label: goal.title }))
  ]);

  const inlineStatusOptions = [
    { value: 'now', label: 'Now' },
    { value: 'later', label: 'Later' },
    { value: 'next', label: 'Next' },
    { value: 'started', label: 'Started' },
    { value: 'waiting', label: 'Waiting' }
  ];

  const baseEstimateOptions = [
    { value: '', label: 'No estimate' },
    { value: '10', label: '10 min' },
    { value: '25', label: '25 min' },
    { value: '45', label: '45 min' },
    { value: '60', label: '60 min' },
    { value: '90', label: '90 min' }
  ];

  const effectiveView = $derived.by(() => {
    if (layoutPreference === 'list') return 'list';
    if (service.currentWorkflow === 'eisenhower_matrix') return 'eisenhower';
    if (layoutPreference === 'board' || service.currentWorkflow === 'kanban') return 'board';
    return 'list';
  });

  /**
  - @author arefin
  - @description Builds estimate selector options including custom durations saved on individual tasks
  */
  function estimateOptionsFor(minutes: number | null) {
    if (minutes === null) return baseEstimateOptions;
    const str = String(minutes);
    if (baseEstimateOptions.some((opt) => opt.value === str)) return baseEstimateOptions;
    return [...baseEstimateOptions, { value: str, label: `${minutes} min` }];
  }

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
      <div class="w-48">
        <SelectField
          value={service.currentWorkflow}
          options={workflowOptions}
          aria-label="Switch prioritization workflow"
          onValueChange={(next) => {
            layoutPreference = 'auto';
            service.switchWorkflow(next as WorkflowType);
          }}
        />
      </div>
    {/if}

    <ToggleGroup.Root
      type="single"
      value={effectiveView === 'list' ? 'list' : 'board'}
      onValueChange={(val) => {
        if (val === 'list' || val === 'board') layoutPreference = val;
      }}
    >
      <ToggleGroup.Item value="list" aria-label="List view" class="gap-1.5">
        <List class="size-3.5" />
        <span class="hidden sm:inline">List</span>
      </ToggleGroup.Item>
      <ToggleGroup.Item value="board" aria-label="Board view" class="gap-1.5">
        <Kanban class="size-3.5" />
        <span class="hidden sm:inline">Board</span>
      </ToggleGroup.Item>
    </ToggleGroup.Root>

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
          class="inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors {service.selectedAreaId === area.id
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground'}"
        >
          <span class="size-2 rounded-full {dotColor(area.color)}"></span>
          {area.name}
        </button>
      {/each}
    </div>

    {#if service.areaGoals.length > 0}
      <div class="w-48">
        <SelectField
          bind:value={service.selectedGoalId}
          options={goalOptions}
          searchable={goalOptions.length > 6}
          size="sm"
          aria-label="Filter by goal"
        />
      </div>
    {/if}
  </div>
{/if}

{#if service.justCameUpCount > 0}
  <div class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/35 bg-primary/10 px-4 py-2.5 text-sm">
    <span class="flex items-center gap-2 font-medium text-primary">
      <Sparkles class="size-4 shrink-0" />
      {service.justCameUpCount} scheduled task{service.justCameUpCount === 1 ? '' : 's'} surfaced for today.
    </span>
    <Button size="sm" variant="secondary" onclick={() => service.surfaceDueTasks()}>
      Surface Due Tasks
    </Button>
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
          <a
            href="/areas"
            class="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Go to Areas
          </a>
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

      {#if service.filteredTasks.length === 0}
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
      {:else if effectiveView === 'eisenhower'}
        <EisenhowerMatrix buckets={service.workflowBuckets} />
      {:else if effectiveView === 'board'}
        <KanbanBoard buckets={service.workflowBuckets} mostUrgentTaskId={service.mostUrgentTaskId} />
      {:else}
        <LayoutGroup id="tasks-buckets">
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
                    <AnimatePresence mode="popLayout" initial={false}>
                    {#each bucket.tasks as task (task.id)}
                      {@const expanded = service.expandedTaskId === task.id}
                      {@const isNextUrgent = task.id === service.mostUrgentTaskId}
                      {@const subtasks = service.subtasksByTask[task.id] ?? []}
                      <MotionDiv
                        key={task.id}
                        layout="position"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={SPRINGS.snappy}
                        class="rounded-xl border transition-colors {expanded
                          ? 'border-primary/50 bg-card shadow-md'
                          : 'border-border bg-card/80 hover:border-border/90 hover:bg-card'}"
                      >
                        <div class="flex items-center gap-3 px-4 py-3">
                          <MotionButton
                            type="button"
                            whileTap={{ scale: 0.85 }}
                            transition={SPRINGS.snappy}
                            onclick={() => service.completeTask(task.id)}
                            class="flex size-5 shrink-0 items-center justify-center rounded-md border border-input bg-background text-transparent transition-colors hover:border-primary hover:text-primary"
                            aria-label="Complete task"
                          >
                            <Check class="size-3.5" />
                          </MotionButton>

                          <button
                            type="button"
                            onclick={() => service.toggleExpand(task.id)}
                            class="min-w-0 flex-1 text-left"
                          >
                            <span class="block truncate text-sm {isNextUrgent ? 'font-bold text-foreground' : 'font-medium text-foreground'}">
                              {task.title}
                            </span>
                            {#if task.progressPercent > 0}
                              <div class="mt-1.5 w-32">
                                <Progress value={task.progressPercent} class="h-1" />
                              </div>
                            {/if}
                          </button>

                          <div class="flex shrink-0 items-center gap-1.5">
                            {#if task.justCameUp}
                              <Badge variant="default">Just Came Up</Badge>
                            {/if}
                            {#if task.isPinned}
                              <Badge variant="default">Pinned</Badge>
                            {/if}
                            {#if task.estimateMinutes}
                              <Badge variant="secondary">{task.estimateMinutes}m</Badge>
                            {/if}
                            {#if task.progressPercent > 0}
                              <Badge variant="outline">{task.progressPercent}%</Badge>
                            {/if}
                            <button
                              type="button"
                              onclick={() => service.openQuickView(task)}
                              class="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                              aria-label="Quick view task"
                              title="Quick view"
                            >
                              <Eye class="size-3.5" />
                            </button>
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

                        <AnimatePresence initial={false}>
                        {#if expanded}
                          <MotionDiv
                            key={`expand-${task.id}`}
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.16, ease: EASE.out }}
                            class="border-t border-border/70 px-4 py-4"
                          >
                            {#if task.description}
                              <div class="mb-4 rounded-xl border border-border/60 bg-background/50 p-3">
                                <RichTextPreview content={task.description} class="text-sm" />
                              </div>
                            {/if}

                            {#if task.extractedLinks.length > 0}
                              <div class="mb-4 flex flex-wrap gap-1.5">
                                {#each task.extractedLinks as link (link)}
                                  <a
                                    href={link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-[11px] text-primary hover:bg-accent"
                                  >
                                    <ExternalLink class="size-3" />
                                    <span class="max-w-48 truncate">{link}</span>
                                  </a>
                                {/each}
                              </div>
                            {/if}

                            <div class="mb-4 space-y-2">
                              <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Subtasks
                              </p>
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
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label="Delete subtask"
                                    onclick={() => service.removeSubtask(task.id, sub.id)}
                                  >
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
                                  size="sm"
                                  class="text-xs"
                                />
                                <Button type="submit" size="sm" variant="secondary">Add</Button>
                              </form>
                            </div>

                            <div class="mb-3 grid grid-cols-1 gap-3 border-t border-border/60 pt-3 sm:grid-cols-3">
                              <SelectField
                                value={task.status}
                                options={inlineStatusOptions}
                                size="sm"
                                aria-label="Task status"
                                onValueChange={(nextStatus) =>
                                  service.updateInlineField(task.id, { status: nextStatus })}
                              />

                              <SelectField
                                value={task.estimateMinutes !== null ? String(task.estimateMinutes) : ''}
                                options={estimateOptionsFor(task.estimateMinutes)}
                                size="sm"
                                aria-label="Time estimate"
                                onValueChange={(val) =>
                                  service.updateInlineField(task.id, {
                                    estimateMinutes: val ? Number(val) : null
                                  })}
                              />

                              <div class="flex items-center gap-2.5 rounded-lg border border-border bg-background px-2.5 py-1.5">
                                <span class="text-[11px] font-medium text-muted-foreground">Progress</span>
                                <Slider
                                  value={task.progressPercent}
                                  min={0}
                                  max={100}
                                  step={10}
                                  aria-label="Task progress"
                                  class="flex-1"
                                  onValueCommit={(val) =>
                                    service.updateInlineField(task.id, { progressPercent: val })}
                                />
                                <span class="w-8 text-right text-[11px] font-semibold tabular-nums">
                                  {task.progressPercent}%
                                </span>
                              </div>
                            </div>

                            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div class="flex flex-wrap items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onclick={() =>
                                    workspace.startFocus(
                                      task.id,
                                      task.estimateMinutes ?? 25,
                                      task.title
                                    )}
                                >
                                  <Timer class="size-3.5" />
                                  Focus
                                </Button>
                                <Button size="sm" variant="outline" onclick={() => service.timeBlockToday(task)}>
                                  <CalendarPlus class="size-3.5" />
                                  Time Block
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onclick={() => service.adjustPriority(task, 10)}
                                  title="Increase priority"
                                >
                                  <ArrowUp class="size-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onclick={() => service.adjustPriority(task, -10)}
                                  title="Decrease priority"
                                >
                                  <ArrowDown class="size-3.5" />
                                </Button>
                              </div>

                              <div class="flex items-center gap-1">
                                <Button size="sm" variant="ghost" onclick={() => service.togglePin(task)} title="Pin task">
                                  <Pin class="size-3.5 {task.isPinned ? 'text-primary' : ''}" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onclick={() => service.duplicateTask(task.id)}
                                  title="Duplicate task"
                                >
                                  <Copy class="size-3.5" />
                                </Button>
                                <Button size="sm" variant="ghost" onclick={() => service.openEdit(task)} title="Edit task">
                                  <Pencil class="size-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onclick={() => service.deleteTask(task.id)}
                                  title="Delete task"
                                >
                                  <Trash2 class="size-3.5 text-destructive" />
                                </Button>
                              </div>
                            </div>
                          </MotionDiv>
                        {/if}
                        </AnimatePresence>
                      </MotionDiv>
                    {/each}
                    </AnimatePresence>
                  </div>
                {/if}
              {/if}
            </section>
          {/each}
        </div>
        </LayoutGroup>
      {/if}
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
                    <span class="shrink-0 text-muted-foreground">
                      {evt.isAllDay ? 'All day' : formatMinutesToClock(evt.startMinute)}
                    </span>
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

<TaskQuickViewSheet
  bind:open={service.quickViewOpen}
  task={service.quickViewTask}
  areas={service.areas}
  goals={service.goals}
  subtasks={service.quickViewTask ? service.subtasksByTask[service.quickViewTask.id] ?? [] : []}
  onEdit={(task) => service.openEdit(task)}
  onComplete={(taskId) => service.completeTask(taskId)}
  onDelete={(taskId) => service.deleteTask(taskId)}
  onStartFocus={(task) => workspace.startFocus(task.id, task.estimateMinutes ?? 25, task.title)}
  onTimeBlock={(task) => service.timeBlockToday(task)}
  onTogglePin={(task) => service.togglePin(task)}
  onToggleSubtask={(taskId, sub) => service.toggleSubtask(taskId, sub)}
  onAddSubtask={async (taskId, title) => {
    service.newSubtaskTitle = title;
    await service.addSubtask(taskId);
  }}
  onRemoveSubtask={(taskId, subId) => service.removeSubtask(taskId, subId)}
/>

<TaskFormSheet />
