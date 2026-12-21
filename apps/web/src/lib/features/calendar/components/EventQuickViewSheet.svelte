<script lang="ts">
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import Clock from '@lucide/svelte/icons/clock';
  import FileText from '@lucide/svelte/icons/file-text';
  import Video from '@lucide/svelte/icons/video';
  import DetailSheet from '@shared/components/DetailSheet.svelte';
  import { formatMinutesToClock } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import type { CalendarEventItem } from '../data_access/calendar.model';

  let {
    open = $bindable(false),
    eventItem,
    selectedDate,
    onSpawnMeetingNote
  }: {
    open?: boolean;
    eventItem: CalendarEventItem | null;
    selectedDate: string;
    onSpawnMeetingNote?: (ev: CalendarEventItem) => void | Promise<void>;
  } = $props();
</script>

<DetailSheet
  bind:open
  title={eventItem?.title ?? 'Calendar Event'}
  description={`External Calendar Event · ${selectedDate}`}
>
  {#snippet headerBadge()}
    {#if eventItem?.isAllDay}
      <Badge variant="secondary">All Day</Badge>
    {/if}
    {#if eventItem?.videoProvider}
      <Badge variant="outline" class="capitalize">{eventItem.videoProvider}</Badge>
    {/if}
  {/snippet}

  {#if eventItem}
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="rounded-xl border border-border/70 bg-background/50 p-4">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Schedule Window</p>
        <p class="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Clock class="size-4 text-primary" />
          {eventItem.isAllDay
            ? 'All Day Event'
            : `${formatMinutesToClock(eventItem.startMinute)} – ${formatMinutesToClock(eventItem.endMinute)}`}
        </p>
      </div>
      <div class="rounded-xl border border-border/70 bg-background/50 p-4">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Linked Meeting Note</p>
        <p class="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
          <CalendarDays class="size-4 text-muted-foreground" />
          {eventItem.meetingNoteId ? 'Linked in Notes' : 'Not created yet'}
        </p>
      </div>
    </div>

    {#if eventItem.meetingUrl}
      <div class="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
        <div class="min-w-0">
          <p class="text-xs font-semibold text-foreground">Video Conferencing Link</p>
          <p class="truncate text-[11px] text-muted-foreground">{eventItem.meetingUrl}</p>
        </div>
        <a
          href={eventItem.meetingUrl}
          target="_blank"
          rel="noreferrer"
          class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Video class="size-3.5" />
          Join Meeting
        </a>
      </div>
    {/if}
  {/if}

  {#snippet footer()}
    <Button type="button" variant="outline" class="min-h-10" onclick={() => (open = false)}>Close</Button>
    {#if eventItem && onSpawnMeetingNote}
      <Button
        type="button"
        class="min-h-10"
        onclick={() => {
          const ev = eventItem;
          open = false;
          onSpawnMeetingNote(ev);
        }}
      >
        <FileText class="size-4" />
        {eventItem.meetingNoteId ? 'Open Meeting Note' : 'Spawn Meeting Note'}
      </Button>
    {/if}
  {/snippet}
</DetailSheet>
