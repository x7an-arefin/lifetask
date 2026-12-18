<script lang="ts">
  import { onMount } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import Video from '@lucide/svelte/icons/video';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Flame from '@lucide/svelte/icons/flame';
  import Clock from '@lucide/svelte/icons/clock';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { formatMinutesToClock } from '@shared/formatters/date';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { CalendarService, setCalendarService } from '../data_access/calendar.service.svelte';
  import TimeBlockFormSheet from './TimeBlockFormSheet.svelte';

  const service = setCalendarService(new CalendarService());
  const hours = Array.from({ length: 16 }, (_, index) => index + 7);

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="TIME BLOCKING"
  title="Daily Calendar"
  description="Read-only external events paired with focused task time blocks and your Next Habit."
>
  {#snippet actions()}
    <Input
      type="date"
      bind:value={service.selectedDate}
      onchange={() => service.load()}
      class="w-40"
      aria-label="Select calendar date"
    />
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
      <Card.Root>
        <Card.Header class="border-b border-border/70 pb-4">
          <div class="flex items-center justify-between">
            <Card.Title class="flex items-center gap-2">
              <CalendarDays class="size-4 text-primary" />
              Hourly Timeline
            </Card.Title>
            <Badge variant="secondary">{service.timeBlocks.length} blocks</Badge>
          </div>
        </Card.Header>
        <Card.Content class="divide-y divide-border/50 p-0">
          {#each hours as hour}
            {@const slotStart = hour * 60}
            {@const slotEnd = slotStart + 60}
            {@const hourEvents = service.events.filter((e) => e.startMinute >= slotStart && e.startMinute < slotEnd)}
            {@const hourBlocks = service.timeBlocks.filter((b) => b.startMinute >= slotStart && b.startMinute < slotEnd)}
            <div class="group flex min-h-16 items-start gap-4 px-5 py-2.5">
              <span class="w-12 shrink-0 pt-1 text-xs font-medium text-muted-foreground">
                {formatMinutesToClock(slotStart)}
              </span>
              <div class="flex flex-1 flex-col gap-1.5">
                {#each hourEvents as evt (evt.id)}
                  <div class="flex items-center justify-between rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs">
                    <span class="font-medium text-foreground">{evt.title}</span>
                    {#if evt.meetingUrl}
                      <a
                        href={evt.meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        class="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:bg-primary/90"
                      >
                        <Video class="size-3" />
                        Join
                      </a>
                    {/if}
                  </div>
                {/each}
                {#each hourBlocks as block (block.id)}
                  {@const swatch = getSwatchClasses(block.color)}
                  <div class="flex items-center justify-between rounded-lg border px-3 py-2 text-xs {swatch.bgClass} {swatch.borderClass}">
                    <div class="flex items-center gap-2">
                      <Clock class="size-3.5 {swatch.textClass}" />
                      <span class="font-semibold text-foreground">{block.title}</span>
                      <span class="text-muted-foreground">({block.durationMinutes}m)</span>
                      <button type="button" aria-label="Edit time block" class="text-primary hover:underline" onclick={() => service.openEdit(block)}>Edit</button>
                    </div>
                    <button
                      type="button"
                      onclick={() => service.removeBlock(block.id)}
                      class="rounded p-1 text-muted-foreground hover:text-destructive"
                      aria-label="Delete time block"
                    >
                      <Trash2 class="size-3.5" />
                    </button>
                  </div>
                {/each}
                {#if hourEvents.length === 0 && hourBlocks.length === 0}
                  <button
                    type="button"
                    onclick={() => service.openCreate(hour)}
                    class="h-8 w-full rounded-lg border border-dashed border-transparent text-left text-xs text-transparent transition-colors group-hover:border-border group-hover:px-3 group-hover:text-muted-foreground"
                  >
                    + Schedule at {formatMinutesToClock(slotStart)}
                  </button>
                {/if}
              </div>
            </div>
          {/each}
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
    </div>
  </div>
{/if}

<TimeBlockFormSheet />
