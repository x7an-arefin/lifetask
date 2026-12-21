<script lang="ts">
  import { onMount } from 'svelte';
  import { AnimatePresence, MotionButton, MotionDiv } from '@humanspeak/svelte-motion';
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import Check from '@lucide/svelte/icons/check';
  import CheckSquare from '@lucide/svelte/icons/check-square';
  import Eye from '@lucide/svelte/icons/eye';
  import Flame from '@lucide/svelte/icons/flame';
  import Play from '@lucide/svelte/icons/play';
  import Smile from '@lucide/svelte/icons/smile';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import StickyNote from '@lucide/svelte/icons/sticky-note';
  import { toast } from 'svelte-sonner';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { areasApiService } from '@features/areas/data_access/areas-api.service';
  import { areasTransformService } from '@features/areas/data_access/areas-transform.service';
  import type { AreaItem } from '@features/areas/data_access/areas.model';
  import { calendarApiService } from '@features/calendar/data_access/calendar-api.service';
  import type { DayPlanModel } from '@features/calendar/data_access/calendar.model';
  import TaskQuickViewSheet from '@features/tasks/components/TaskQuickViewSheet.svelte';
  import { tasksApiService } from '@features/tasks/data_access/tasks-api.service';
  import { tasksTransformService } from '@features/tasks/data_access/tasks-transform.service';
  import type { NextOverviewArea, TaskItem, TaskSubtaskItem } from '@features/tasks/data_access/tasks.model';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { dotColor } from '@shared/formatters/colors';
  import { formatMinutesToClock, todayIsoDate } from '@shared/formatters/date';
  import { SPRINGS, staggerTransition } from '@shared/motion';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';

  const workspace = getWorkspaceService();
  let loading = $state(true);
  let surfacing = $state(false);
  let dayPlan = $state<DayPlanModel | null>(null);
  let justCameUp = $state<TaskItem[]>([]);
  let areaBuckets = $state<NextOverviewArea[]>([]);
  let areas = $state<AreaItem[]>([]);
  let quickViewOpen = $state(false);
  let quickViewTask = $state<TaskItem | null>(null);
  let quickViewSubtasks = $state<TaskSubtaskItem[]>([]);

  /**
  - @author arefin
  - @description Returns a calm time-of-day greeting for the Today Command Center header
  */
  function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  /**
  - @author arefin
  - @description Loads today's prioritized tasks across areas, due queue, and calendar timeline
  */
  async function loadToday(): Promise<void> {
    loading = true;
    const today = todayIsoDate();
    try {
      const [overview, plan, rawAreas] = await Promise.all([
        tasksApiService.getNextOverview(today),
        calendarApiService.getDay(today).catch(() => null),
        areasApiService.list().catch(() => [])
      ]);
      justCameUp = (overview.justCameUp ?? []).map((row) => tasksTransformService.fromApi(row));
      areaBuckets = overview.areas ?? [];
      dayPlan = plan;
      areas = rawAreas.map((row) => areasTransformService.fromApi(row));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load Today overview');
    } finally {
      loading = false;
    }
  }

  /**
  - @author arefin
  - @description Surfaces scheduled future tasks whose start date has arrived today
  */
  async function handleSurfaceDue(): Promise<void> {
    surfacing = true;
    try {
      const result = await tasksApiService.surfaceDue(todayIsoDate());
      toast.success(
        result.surfacedCount > 0
          ? `Surfaced ${result.surfacedCount} due task${result.surfacedCount === 1 ? '' : 's'}`
          : 'No additional due tasks pending'
      );
      await Promise.all([loadToday(), workspace.loadOverview()]);
    } finally {
      surfacing = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side Task Quick View sheet and loads subtasks for inspection
  */
  async function openTaskQuickView(task: TaskItem): Promise<void> {
    quickViewTask = task;
    quickViewOpen = true;
    quickViewSubtasks = await tasksApiService.listSubtasks(task.id).catch(() => []);
  }

  /**
  - @author arefin
  - @description Toggles completion of a subtask inside the Today Quick View sheet
  */
  async function toggleQuickViewSubtask(_taskId: string, sub: TaskSubtaskItem): Promise<void> {
    const updated = await tasksApiService.toggleSubtask(sub.id, !sub.isCompleted);
    quickViewSubtasks = quickViewSubtasks.map((item) => (item.id === sub.id ? updated : item));
  }

  /**
  - @author arefin
  - @description Completes a task directly from the Today dashboard and refreshes metrics
  */
  async function completeTask(taskId: string): Promise<void> {
    try {
      await tasksApiService.complete(taskId);
      quickViewOpen = false;
      toast.success('Completed and moved to Logbook');
      await Promise.all([loadToday(), workspace.loadOverview()]);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to complete task');
    }
  }

  /**
  - @author arefin
  - @description Marks or skips the Next Habit card and refreshes Today telemetry
  */
  async function trackNextHabit(habitId: string, status: 'completed' | 'skipped'): Promise<void> {
    await calendarApiService.trackHabit(habitId, status, todayIsoDate());
    toast.success(status === 'completed' ? 'Habit completed!' : 'Habit skipped for today');
    await Promise.all([loadToday(), workspace.loadOverview()]);
  }

  onMount(() => {
    loadToday();
  });
</script>

<PageHeader
  eyebrow={`TODAY · ${todayIsoDate()}`}
  title={`${getGreeting()}, ready to focus`}
  description="Your ADHD-friendly calm cockpit: top commitments per Area, today's schedule, and next habit."
>
  {#snippet actions()}
    <Button variant="outline" onclick={() => workspace.openMoodSheet()}>
      <Smile class="size-4" />
      Log Mood
    </Button>
    <Button variant="outline" onclick={() => (workspace.quickNoteOpen = true)}>
      <StickyNote class="size-4" />
      Quick Note
    </Button>
    <Button href="/tasks">
      <CheckSquare class="size-4" />
      Open Tasks
    </Button>
  {/snippet}
</PageHeader>

{#if loading}
  <SkeletonGrid variant="kpi" />
{:else}
  <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
    <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(0)}>
      <Card.Root>
        <Card.Header class="pb-1">
          <Card.Title class="text-xs uppercase tracking-wider text-muted-foreground">Just Came Up</Card.Title>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-3xl font-bold">{justCameUp.length}</span>
          <Button size="sm" variant="secondary" disabled={surfacing} onclick={handleSurfaceDue}>
            Surface Due
          </Button>
        </Card.Content>
      </Card.Root>
    </MotionDiv>

    <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(1)}>
      <Card.Root>
        <Card.Header class="pb-1">
          <Card.Title class="text-xs uppercase tracking-wider text-muted-foreground">Pending Habits</Card.Title>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-3xl font-bold">{dayPlan?.pendingHabitsCount ?? workspace.pendingHabitsCount}</span>
          <Button size="sm" variant="ghost" href="/habits">
            Matrix
            <ArrowRight class="size-3.5" />
          </Button>
        </Card.Content>
      </Card.Root>
    </MotionDiv>

    <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(2)}>
      <Card.Root>
        <Card.Header class="pb-1">
          <Card.Title class="text-xs uppercase tracking-wider text-muted-foreground">Time Blocks</Card.Title>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-3xl font-bold">{dayPlan?.timeBlocks.length ?? 0}</span>
          <Button size="sm" variant="ghost" href="/calendar">
            Planner
            <ArrowRight class="size-3.5" />
          </Button>
        </Card.Content>
      </Card.Root>
    </MotionDiv>

    <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(3)}>
      <Card.Root>
        <Card.Header class="pb-1">
          <Card.Title class="text-xs uppercase tracking-wider text-muted-foreground">Overdue Check-ins</Card.Title>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-3xl font-bold">{workspace.overduePeopleCount}</span>
          <Button size="sm" variant="ghost" href="/people">
            People
            <ArrowRight class="size-3.5" />
          </Button>
        </Card.Content>
      </Card.Root>
    </MotionDiv>
  </div>

  {#if justCameUp.length > 0}
    <Card.Root class="mt-6 border-primary/40 bg-primary/5">
      <Card.Header class="pb-2">
        <div class="flex items-center justify-between gap-2">
          <Card.Title class="flex items-center gap-2 text-sm text-primary">
            <Sparkles class="size-4" />
            Surfaced For Today ({justCameUp.length})
          </Card.Title>
          <Button size="sm" variant="outline" href="/tasks">Triage All</Button>
        </div>
      </Card.Header>
      <Card.Content class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {#each justCameUp.slice(0, 6) as task (task.id)}
            <MotionDiv
              key={task.id}
              layout="position"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={SPRINGS.snappy}
              class="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5"
            >
              <button type="button" onclick={() => openTaskQuickView(task)} class="min-w-0 flex-1 text-left hover:text-primary">
                <p class="truncate text-sm font-medium">{task.title}</p>
                <p class="text-[11px] text-muted-foreground">
                  Urgency {task.urgencyScore} {task.estimateMinutes ? `· ${task.estimateMinutes}m` : ''}
                </p>
              </button>
              <div class="flex shrink-0 items-center gap-1">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Start focus timer"
                  onclick={() => workspace.startFocus(task.id, task.estimateMinutes ?? 25, task.title)}
                >
                  <Play class="size-3.5" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Complete task"
                  onclick={() => completeTask(task.id)}
                >
                  <Check class="size-3.5" />
                </Button>
              </div>
            </MotionDiv>
          {/each}
        </AnimatePresence>
      </Card.Content>
    </Card.Root>
  {/if}

  <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
    <div class="space-y-4 lg:col-span-2">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-foreground">Next to Work On Across Areas</h2>
        <Button size="sm" variant="ghost" href="/tasks">Full Board</Button>
      </div>

      {#if areaBuckets.length === 0}
        <Card.Root>
          <Card.Content class="py-10 text-center text-sm text-muted-foreground">
            All active Area queues are clear. Add a new task or review your Backlog on the Tasks board.
          </Card.Content>
        </Card.Root>
      {:else}
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          {#each areaBuckets as area, areaIdx (area.areaId)}
            {@const normalized = area.tasks.slice(0, 4).map((raw) => tasksTransformService.fromApi(raw))}
            <MotionDiv
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={staggerTransition(areaIdx)}
            >
              <Card.Root>
                <Card.Header class="pb-2">
                  <div class="flex items-center justify-between">
                    <Card.Title class="flex items-center gap-2 text-sm">
                      <span class="size-2.5 rounded-full {dotColor(area.color)}"></span>
                      {area.areaName}
                    </Card.Title>
                    <Badge variant="outline" class="text-[10px] uppercase">{area.workflow.replaceAll('_', ' ')}</Badge>
                  </div>
                </Card.Header>
                <Card.Content class="space-y-2">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {#each normalized as task (task.id)}
                      <MotionDiv
                        key={task.id}
                        layout="position"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={SPRINGS.snappy}
                        class="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/60 px-2.5 py-2"
                      >
                        <MotionButton
                          type="button"
                          whileTap={{ scale: 0.85 }}
                          transition={SPRINGS.snappy}
                          onclick={() => completeTask(task.id)}
                          class="flex size-5 shrink-0 items-center justify-center rounded-full border border-muted-foreground/50 text-muted-foreground hover:border-primary hover:bg-primary hover:text-primary-foreground"
                          aria-label={`Complete ${task.title}`}
                        >
                          <Check class="size-3" />
                        </MotionButton>
                        <button
                          type="button"
                          onclick={() => openTaskQuickView(task)}
                          class="min-w-0 flex-1 truncate text-left text-xs font-medium text-foreground hover:text-primary"
                        >
                          {task.title}
                        </button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          class="h-7 w-7"
                          aria-label="Quick view task"
                          onclick={() => openTaskQuickView(task)}
                        >
                          <Eye class="size-3" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          class="h-7 w-7"
                          aria-label="Start focus session"
                          onclick={() => workspace.startFocus(task.id, task.estimateMinutes ?? 25, task.title)}
                        >
                          <Play class="size-3" />
                        </Button>
                      </MotionDiv>
                    {/each}
                  </AnimatePresence>
                </Card.Content>
              </Card.Root>
            </MotionDiv>
          {/each}
        </div>
      {/if}
    </div>

    <div class="space-y-4">
      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between">
            <Card.Title class="flex items-center gap-2 text-sm">
              <Flame class="size-4 text-primary" />
              Next Habit
            </Card.Title>
            <Button size="sm" variant="ghost" href="/habits">All</Button>
          </div>
        </Card.Header>
        <Card.Content>
          {#if dayPlan?.nextHabit}
            <div class="space-y-3">
              <div class="flex items-center gap-2.5">
                <span class="size-3 rounded-full {dotColor(dayPlan.nextHabit.color)}"></span>
                <div>
                  <p class="text-sm font-semibold">{dayPlan.nextHabit.name}</p>
                  <p class="text-xs text-muted-foreground">
                    {dayPlan.nextHabit.scheduledTime ?? 'Flexible today'}
                    {dayPlan.nextHabit.timeNeededMinutes ? ` · ${dayPlan.nextHabit.timeNeededMinutes}m` : ''}
                  </p>
                </div>
              </div>
              <div class="flex gap-2">
                <Button size="sm" class="flex-1" onclick={() => trackNextHabit(dayPlan!.nextHabit!.id, 'completed')}>
                  Done
                </Button>
                <Button size="sm" variant="outline" onclick={() => trackNextHabit(dayPlan!.nextHabit!.id, 'skipped')}>
                  Skip
                </Button>
              </div>
            </div>
          {:else}
            <p class="text-xs text-muted-foreground">All habits scheduled for today are complete.</p>
          {/if}
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between">
            <Card.Title class="flex items-center gap-2 text-sm">
              <CalendarDays class="size-4 text-primary" />
              Today's Timeline
            </Card.Title>
            <Button size="sm" variant="ghost" href="/calendar">Calendar</Button>
          </div>
        </Card.Header>
        <Card.Content class="space-y-2">
          {#if !dayPlan || (dayPlan.events.length === 0 && dayPlan.timeBlocks.length === 0)}
            <p class="text-xs text-muted-foreground">No events or focus blocks scheduled today yet.</p>
          {:else}
            {#each dayPlan.events as ev (ev.id)}
              <div class="rounded-lg border border-border bg-background/70 px-3 py-2 text-xs">
                <p class="font-medium text-foreground">{ev.title}</p>
                <p class="text-[11px] text-muted-foreground">
                  {ev.isAllDay ? 'All day' : `${formatMinutesToClock(ev.startMinute)} – ${formatMinutesToClock(ev.endMinute)}`}
                </p>
              </div>
            {/each}
            {#each dayPlan.timeBlocks as block (block.id)}
              <div class="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs">
                <p class="font-medium text-foreground">{block.title}</p>
                <p class="text-[11px] text-primary">
                  {formatMinutesToClock(block.startMinute)} · {block.durationMinutes} min
                </p>
              </div>
            {/each}
          {/if}
        </Card.Content>
      </Card.Root>
    </div>
  </div>
{/if}

<TaskQuickViewSheet
  bind:open={quickViewOpen}
  task={quickViewTask}
  {areas}
  subtasks={quickViewSubtasks}
  onComplete={(taskId) => completeTask(taskId)}
  onStartFocus={(task) => workspace.startFocus(task.id, task.estimateMinutes ?? 25, task.title)}
  onToggleSubtask={toggleQuickViewSubtask}
/>
