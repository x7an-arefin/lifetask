<script lang="ts">
  import { onMount } from 'svelte';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Clock from '@lucide/svelte/icons/clock';
  import Eye from '@lucide/svelte/icons/eye';
  import FileText from '@lucide/svelte/icons/file-text';
  import Flame from '@lucide/svelte/icons/flame';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Video from '@lucide/svelte/icons/video';
  import { tasksApiService } from '@features/tasks/data_access/tasks-api.service';
  import { tasksTransformService } from '@features/tasks/data_access/tasks-transform.service';
  import type { TaskItem } from '@features/tasks/data_access/tasks.model';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import SmartDatePicker from '@shared/components/SmartDatePicker.svelte';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { formatMinutesToClock, todayIsoDate } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import type { CalendarEventItem } from '../data_access/calendar.model';
  import { CalendarService, setCalendarService } from '../data_access/calendar.service.svelte';
  import EventQuickViewSheet from './EventQuickViewSheet.svelte';
  import TimeBlockFormSheet from './TimeBlockFormSheet.svelte';

  const service = setCalendarService(new CalendarService());
  const startHour = 7;
  const endHour = 22;
  const pxPerMinute = 1.1;
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, index) => index + startHour);

  let unscheduledTasks = $state<TaskItem[]>([]);
  let draggedTask = $state<TaskItem | null>(null);
  let hoveredHour = $state<number | null>(null);
  let nowTick = $state(Date.now());
  let quickViewEventOpen = $state(false);
  let quickViewEvent = $state<CalendarEventItem | null>(null);

  const nowMinutes = $derived.by(() => {
    const d = new Date(nowTick);
    return d.getHours() * 60 + d.getMinutes();
  });

  const isToday = $derived(service.selectedDate === todayIsoDate());
  const allDayEvents = $derived(service.events.filter((ev) => ev.isAllDay));
  const timedEvents = $derived(service.events.filter((ev) => !ev.isAllDay));

  /**
  - @author arefin
  - @description Loads active prioritized tasks available to drag onto the daily time-blocking canvas
  */
  async function loadUnscheduledTasks(): Promise<void> {
    const res = await tasksApiService.listPrioritized().catch(() => ({ items: [] }));
    unscheduledTasks = res.items.slice(0, 12).map((row) => tasksTransformService.fromApi(row));
  }

  /**
  - @author arefin
  - @description Schedules a dragged task into a targeted hour slot on the active calendar date
  */
  async function handleHourDrop(event: DragEvent, hour: number): Promise<void> {
    event.preventDefault();
    const task = draggedTask;
    draggedTask = null;
    hoveredHour = null;
    if (!task) return;
    await service.scheduleTask(task, hour * 60);
  }

  /**
  - @author arefin
  - @description Computes pixel top offset and height on the proportional daily timeline grid
  */
  function blockGeometry(startMinute: number, durationMinutes: number): { top: number; height: number } {
    const gridStart = startHour * 60;
    const clampedStart = Math.max(gridStart, startMinute);
    const top = (clampedStart - gridStart) * pxPerMinute;
    const height = Math.max(28, durationMinutes * pxPerMinute);
    return { top, height };
  }

  onMount(() => {
    service.load();
    loadUnscheduledTasks();
    const timer = setInterval(() => {
      nowTick = Date.now();
    }, 30000);
    return () => clearInterval(timer);
  });
</script>

<PageHeader
  eyebrow="TIME BLOCKING"
  title="Daily Calendar"
  description="Proportional daily time-blocking paired with calendar events and meeting notes."
>
  {#snippet actions()}
    <div class="flex items-center gap-1.5">
      <Button variant="outline" size="icon" aria-label="Previous day" onclick={() => service.shiftDate(-1)}>
        <ChevronLeft class="size-4" />
      </Button>
      <div class="w-44">
        <SmartDatePicker
          bind:value={service.selectedDate}
          allowClear={false}
          aria-label="Select calendar date"
          onChange={() => service.load()}
        />
      </div>
      <Button variant="outline" size="icon" aria-label="Next day" onclick={() => service.shiftDate(1)}>
        <ChevronRight class="size-4" />
      </Button>
      {#if !isToday}
        <Button
          variant="ghost"
          size="sm"
          onclick={() => {
            service.selectedDate = todayIsoDate();
            service.load();
          }}
        >
          Today
        </Button>
      {/if}
    </div>
    <Button onclick={() => service.openCreate(9)}>
      <Plus class="size-4" />
      New Block
    </Button>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="list" count={8} />
{:else}
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
    <div class="lg:col-span-2">
      <Card.Root class="overflow-hidden">
        <Card.Header class="border-b border-border/70 pb-4">
          <div class="flex items-center justify-between gap-2">
            <Card.Title class="flex items-center gap-2">
              <CalendarDays class="size-4 text-primary" />
              Proportional Day Canvas
            </Card.Title>
            <div class="flex items-center gap-2">
              <Badge variant="outline">
                {service.events.length} {service.events.length === 1 ? 'event' : 'events'}
              </Badge>
              <Badge variant="secondary">
                {service.timeBlocks.length} {service.timeBlocks.length === 1 ? 'block' : 'blocks'}
              </Badge>
            </div>
          </div>

          {#if allDayEvents.length > 0}
            <div class="mt-3 flex flex-wrap gap-2">
              {#each allDayEvents as ev (ev.id)}
                <div class="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/60 px-2.5 py-1 text-xs">
                  <button
                    type="button"
                    onclick={() => {
                      quickViewEvent = ev;
                      quickViewEventOpen = true;
                    }}
                    class="font-medium hover:text-primary"
                  >
                    {ev.title}
                  </button>
                  <button
                    type="button"
                    onclick={() => service.openOrSpawnMeetingNote(ev)}
                    class="text-[11px] font-medium text-primary hover:underline"
                  >
                    {ev.meetingNoteId ? 'Open Note' : '+ Meeting Note'}
                  </button>
                </div>
              {/each}
            </div>
          {/if}
        </Card.Header>

        <Card.Content class="p-0">
          <div class="relative select-none" style={`height:${hours.length * 60 * pxPerMinute}px`}>
            {#each hours as hour, idx (hour)}
              {@const top = idx * 60 * pxPerMinute}
              <div
                role="region"
                aria-label={`${formatMinutesToClock(hour * 60)} slot`}
                style={`top:${top}px; height:${60 * pxPerMinute}px`}
                ondragover={(event) => {
                  event.preventDefault();
                  hoveredHour = hour;
                }}
                ondragleave={() => {
                  if (hoveredHour === hour) hoveredHour = null;
                }}
                ondrop={(event) => handleHourDrop(event, hour)}
                class="group absolute inset-x-0 flex items-start border-b border-border/50 px-4 transition-colors {hoveredHour === hour
                  ? 'bg-primary/10'
                  : 'hover:bg-accent/20'}"
              >
                <span class="w-14 shrink-0 pt-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                  {formatMinutesToClock(hour * 60)}
                </span>
                <button
                  type="button"
                  onclick={() => service.openCreate(hour)}
                  class="mt-1.5 flex-1 rounded-md px-2 py-1 text-left text-[11px] text-transparent transition-colors group-hover:text-muted-foreground"
                >
                  + Schedule at {formatMinutesToClock(hour * 60)}
                </button>
              </div>
            {/each}

            {#if isToday && nowMinutes >= startHour * 60 && nowMinutes <= (endHour + 1) * 60}
              {@const nowTop = (nowMinutes - startHour * 60) * pxPerMinute}
              <div
                class="pointer-events-none absolute right-3 left-18 z-20 flex items-center"
                style={`top:${nowTop}px`}
              >
                <span class="size-2 -ml-1 rounded-full bg-destructive"></span>
                <span class="h-0.5 flex-1 bg-destructive/80"></span>
              </div>
            {/if}

            {#each timedEvents as ev (ev.id)}
              {@const geom = blockGeometry(ev.startMinute, Math.max(25, ev.endMinute - ev.startMinute))}
              <div
                style={`top:${geom.top}px; height:${geom.height}px`}
                class="absolute right-3 left-20 z-10 flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-muted/85 px-3 py-1.5 text-xs shadow-xs backdrop-blur-xs"
              >
                <div class="min-w-0">
                  <p class="truncate font-semibold text-foreground">{ev.title}</p>
                  <p class="text-[11px] text-muted-foreground">
                    {formatMinutesToClock(ev.startMinute)} – {formatMinutesToClock(ev.endMinute)}
                  </p>
                </div>
                <div class="flex shrink-0 items-center gap-1.5">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    class="h-7 w-7"
                    aria-label="Quick view event"
                    onclick={() => {
                      quickViewEvent = ev;
                      quickViewEventOpen = true;
                    }}
                  >
                    <Eye class="size-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    class="h-7 px-2 text-[11px]"
                    onclick={() => service.openOrSpawnMeetingNote(ev)}
                  >
                    <FileText class="size-3" />
                    {ev.meetingNoteId ? 'Note' : 'Meeting Note'}
                  </Button>
                  {#if ev.meetingUrl}
                    <a
                      href={ev.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      class="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2 text-[11px] font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      <Video class="size-3" />
                      Join
                    </a>
                  {/if}
                </div>
              </div>
            {/each}

            {#each service.timeBlocks as block (block.id)}
              {@const geom = blockGeometry(block.startMinute, block.durationMinutes)}
              {@const swatch = getSwatchClasses(block.color)}
              <div
                style={`top:${geom.top}px; height:${geom.height}px`}
                class="absolute right-3 left-20 z-10 flex items-start justify-between gap-2 overflow-hidden rounded-xl border px-3 py-2 text-xs shadow-xs {swatch.bgClass} {swatch.borderClass}"
              >
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <Clock class="size-3.5 shrink-0 {swatch.textClass}" />
                    <span class="truncate font-semibold text-foreground">{block.title}</span>
                  </div>
                  <p class="mt-0.5 text-[11px] text-muted-foreground">
                    {formatMinutesToClock(block.startMinute)} · {block.durationMinutes}m
                  </p>
                </div>
                <div class="flex shrink-0 items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    class="h-7 w-7"
                    aria-label="Edit time block"
                    onclick={() => service.openEdit(block)}
                  >
                    <Pencil class="size-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    class="h-7 w-7 text-muted-foreground hover:text-destructive"
                    aria-label="Delete time block"
                    onclick={() => service.removeBlock(block.id)}
                  >
                    <Trash2 class="size-3" />
                  </Button>
                </div>
              </div>
            {/each}
          </div>
        </Card.Content>
      </Card.Root>
    </div>

    <div class="flex flex-col gap-4">
      <Card.Root>
        <Card.Header>
          <Card.Title class="flex items-center gap-2 text-sm">
            <Flame class="size-4 text-primary" />
            Next Habit
          </Card.Title>
        </Card.Header>
        <Card.Content>
          {#if service.nextHabit}
            {@const habit = service.nextHabit}
            <p class="text-base font-semibold text-foreground">{habit.name}</p>
            {#if habit.scheduledTime}
              <p class="mt-1 text-xs text-muted-foreground">Scheduled at {habit.scheduledTime}</p>
            {/if}
            <div class="mt-4 flex items-center gap-2">
              <Button class="flex-1" onclick={() => service.trackNextHabit(habit.id, 'completed')}>
                Complete
              </Button>
              <Button variant="outline" onclick={() => service.trackNextHabit(habit.id, 'skipped')}>
                Skip Today
              </Button>
            </div>
          {:else}
            <p class="text-xs text-muted-foreground">All scheduled habits for today are complete.</p>
          {/if}
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header class="pb-2">
          <Card.Title class="text-sm">Prioritized Task Queue</Card.Title>
          <Card.Description class="text-xs">
            Drag any task onto the timeline or click + 9 AM to block focus time.
          </Card.Description>
        </Card.Header>
        <Card.Content class="space-y-2">
          {#if unscheduledTasks.length === 0}
            <p class="py-4 text-center text-xs text-muted-foreground">No pending tasks available.</p>
          {:else}
            {#each unscheduledTasks as task (task.id)}
              <div
                role="article"
                draggable="true"
                ondragstart={() => {
                  draggedTask = task;
                }}
                ondragend={() => {
                  draggedTask = null;
                  hoveredHour = null;
                }}
                class="flex cursor-grab items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-3 py-2 text-xs hover:border-primary/40 active:cursor-grabbing"
              >
                <div class="min-w-0">
                  <p class="truncate font-medium text-foreground">{task.title}</p>
                  <p class="text-[11px] text-muted-foreground">
                    {task.estimateMinutes ? `${task.estimateMinutes}m` : '60m default'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  class="h-7 px-2 text-[11px]"
                  onclick={() => service.scheduleTask(task, 540)}
                >
                  + 9 AM
                </Button>
              </div>
            {/each}
          {/if}
        </Card.Content>
      </Card.Root>
    </div>
  </div>
{/if}

<EventQuickViewSheet
  bind:open={quickViewEventOpen}
  eventItem={quickViewEvent}
  selectedDate={service.selectedDate}
  onSpawnMeetingNote={(ev) => service.openOrSpawnMeetingNote(ev)}
/>

<TimeBlockFormSheet />
