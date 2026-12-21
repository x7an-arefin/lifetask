<script lang="ts">
  import { onMount } from 'svelte';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Eye from '@lucide/svelte/icons/eye';
  import Flame from '@lucide/svelte/icons/flame';
  import LayoutTemplate from '@lucide/svelte/icons/layout-template';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { habitsApiService } from '@features/habits/data_access/habits-api.service';
  import type { WellbeingCheckinItem } from '@features/habits/data_access/habits.model';
  import { PixelHeatmap, type HeatmapCell } from '@shared/charts';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { formatJournalHeading, formatMonthHeading, todayIsoDate } from '@shared/formatters/date';
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import type { JournalEntryItem } from '../data_access/journal.model';
  import { JournalService, setJournalService } from '../data_access/journal.service.svelte';
  import JournalFormSheet from './JournalFormSheet.svelte';
  import JournalQuickViewSheet from './JournalQuickViewSheet.svelte';

  const service = setJournalService(new JournalService());
  const today = todayIsoDate();
  const weekdayLabels = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  let moodByDate = $state<Record<string, WellbeingCheckinItem>>({});
  let quickViewOpen = $state(false);
  let quickViewEntry = $state<JournalEntryItem | null>(null);
  let deletingEntry = $state<JournalEntryItem | null>(null);

  const writingHeatmap = $derived.by<HeatmapCell[]>(() => {
    const counts = new Map<string, number>();
    for (const entry of service.entries) {
      const score = entry.wordCount > 120 ? 4 : entry.wordCount > 40 ? 3 : 2;
      counts.set(entry.entryDate, score);
    }
    const now = new Date();
    const cells: HeatmapCell[] = [];
    for (let offset = 83; offset >= 0; offset -= 1) {
      const d = new Date(now);
      d.setDate(d.getDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      const val = counts.get(iso) ?? 0;
      cells.push({
        date: iso,
        value: val,
        label: val > 0 ? `${iso} · Entry written` : `${iso} · Rest day`
      });
    }
    return cells;
  });

  /**
  - @author arefin
  - @description Loads journal entries and matches corresponding daily mood ratings by entry date
  */
  async function loadPageData(): Promise<void> {
    await service.load();
    const checkins = await habitsApiService.listWellbeingCheckins(100).catch(() => []);
    moodByDate = Object.fromEntries(checkins.map((item) => [item.checkinDate, item]));
  }

  /**
  - @author arefin
  - @description Confirms permanent deletion of the selected journal reflection entry
  */
  async function confirmDelete(): Promise<void> {
    if (!deletingEntry) return;
    const id = deletingEntry.id;
    deletingEntry = null;
    await service.deleteEntry(id);
  }

  onMount(() => {
    loadPageData();
  });
</script>

<PageHeader
  eyebrow="PRIVATE REFLECTION"
  title="Journal"
  description="Chronological reflection stream with serif Markdown writing, customizable templates, and Happy Memories."
  serif={true}
>
  {#snippet actions()}
    <a
      href="/journal/templates"
      class="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium hover:bg-accent"
    >
      <LayoutTemplate class="size-4" />
      Templates
    </a>
    <a
      href="/journal/memories"
      class="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium hover:bg-accent"
    >
      <Sparkles class="size-4" />
      Memories
    </a>
    <Button onclick={() => service.openCreate()}>
      <Plus class="size-4" />
      New Entry
    </Button>
  {/snippet}
</PageHeader>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
  <div class="lg:col-span-8">
    {#if service.loading}
      <SkeletonGrid variant="list" count={5} />
    {:else if service.entries.length === 0}
      <EmptyState
        icon={BookOpen}
        title="Your journal is waiting"
        description="Write a brief daily reflection or backfill a past date."
      >
        {#snippet action()}
          <Button onclick={() => service.openCreate()}>
            <Plus class="size-4" />
            Write Today's Entry
          </Button>
        {/snippet}
      </EmptyState>
    {:else}
      <div class="flex flex-col gap-8">
        {#each service.groupedMonths as group (group.yearMonth)}
          <section class="flex flex-col gap-4">
            <h2 class="font-reflection text-2xl text-foreground">
              {formatMonthHeading(group.yearMonth)}
            </h2>
            {#each group.entries as entry (entry.id)}
              {@const dateObj = new Date(`${entry.entryDate}T00:00:00`)}
              {@const monthAbbr = dateObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
              {@const dayNum = dateObj.getDate()}
              {@const dayMood = moodByDate[entry.entryDate]}
              <Card.Root>
                <Card.Header class="pb-3">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-start gap-3.5">
                      <div class="flex w-11 shrink-0 flex-col items-center rounded-lg border border-border bg-muted/50 py-1.5 text-center">
                        <span class="text-[9px] font-bold tracking-wider text-muted-foreground">{monthAbbr}</span>
                        <span class="text-sm font-bold leading-tight text-foreground">{dayNum}</span>
                      </div>
                      <div>
                        <p class="font-reflection text-xl text-foreground">
                          {formatJournalHeading(entry.entryDate)}
                        </p>
                        {#if entry.title}
                          <p class="mt-0.5 text-sm font-medium text-muted-foreground">{entry.title}</p>
                        {/if}
                      </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      {#if dayMood?.moodScore}
                        <Badge variant="outline">Mood {dayMood.moodScore}/5</Badge>
                      {/if}
                      {#if entry.isHappyMemory}
                        <Badge variant="default">
                          <Sparkles class="size-3" />
                          Memory
                        </Badge>
                      {/if}
                      <Button
                        size="sm"
                        variant="ghost"
                        onclick={() => {
                          quickViewEntry = entry;
                          quickViewOpen = true;
                        }}
                        aria-label="Quick view entry"
                      >
                        <Eye class="size-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onclick={() => service.openEdit(entry)} aria-label="Edit entry">
                        <Pencil class="size-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onclick={() => (deletingEntry = entry)}
                        aria-label="Delete entry"
                      >
                        <Trash2 class="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </Card.Header>
                <Card.Content>
                  <RichTextPreview content={entry.content} serif={true} />
                </Card.Content>
              </Card.Root>
            {/each}
          </section>
        {/each}
      </div>
    {/if}
  </div>

  <aside class="flex flex-col gap-4 lg:col-span-4">
    <Card.Root>
      <Card.Header class="pb-3">
        <div class="flex items-center justify-between">
          <Card.Title class="font-reflection text-lg">{formatMonthHeading(service.selectedMonth)}</Card.Title>
          <div class="flex items-center gap-1">
            <Button size="sm" variant="ghost" onclick={() => service.shiftMonth(-1)} aria-label="Previous month">
              <ChevronLeft class="size-4" />
            </Button>
            <Button size="sm" variant="ghost" onclick={() => service.shiftMonth(1)} aria-label="Next month">
              <ChevronRight class="size-4" />
            </Button>
          </div>
        </div>
      </Card.Header>
      <Card.Content>
        <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase text-muted-foreground">
          {#each weekdayLabels as label}
            <span>{label}</span>
          {/each}
        </div>
        <div class="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
          {#each service.calendarCells as cell}
            {#if cell.day === null}
              <span class="h-8"></span>
            {:else}
              {@const hasEntry = cell.isoDate ? service.entryDatesSet.has(cell.isoDate) : false}
              {@const isToday = cell.isoDate === today}
              <button
                type="button"
                onclick={() => cell.isoDate && service.openForDate(cell.isoDate)}
                class="relative flex h-8 w-full items-center justify-center rounded-lg font-medium transition-colors {isToday
                  ? 'bg-primary text-primary-foreground'
                  : hasEntry
                    ? 'bg-primary/15 text-primary hover:bg-primary/25'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'}"
              >
                {cell.day}
                {#if hasEntry && !isToday}
                  <span class="absolute bottom-1 size-1 rounded-full bg-primary"></span>
                {/if}
              </button>
            {/if}
          {/each}
        </div>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-3">
        <Card.Title class="text-sm">Browse Archive</Card.Title>
      </Card.Header>
      <Card.Content class="flex flex-col gap-1.5">
        <button
          type="button"
          onclick={() => (service.filterMode = 'all')}
          class="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors {service.filterMode === 'all'
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground'}"
        >
          <span>All time</span>
          <span>{service.entries.length}</span>
        </button>
        <button
          type="button"
          onclick={() => (service.filterMode = 'month')}
          class="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors {service.filterMode === 'month'
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground'}"
        >
          <span>{formatMonthHeading(service.selectedMonth)}</span>
        </button>
        <button
          type="button"
          onclick={() => (service.filterMode = 'memories')}
          class="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors {service.filterMode === 'memories'
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground'}"
        >
          <span>Happy Memories</span>
          <span>{service.stats.totalMemories}</span>
        </button>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header>
        <Card.Title class="text-sm">Journaling Telemetry</Card.Title>
      </Card.Header>
      <Card.Content class="space-y-4">
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-lg border border-border bg-muted/40 p-3">
            <p class="text-[11px] uppercase tracking-wider text-muted-foreground">Total Entries</p>
            <p class="mt-1 text-xl font-bold">{service.stats.totalEntries}</p>
          </div>
          <div class="rounded-lg border border-border bg-muted/40 p-3">
            <p class="text-[11px] uppercase tracking-wider text-muted-foreground">Memories</p>
            <p class="mt-1 text-xl font-bold">{service.stats.totalMemories}</p>
          </div>
          <div class="rounded-lg border border-border bg-muted/40 p-3">
            <p class="text-[11px] uppercase tracking-wider text-muted-foreground">Current Streak</p>
            <p class="mt-1 inline-flex items-center gap-1 text-xl font-bold">
              <Flame class="size-4 text-primary" />
              {service.stats.currentStreak}
            </p>
          </div>
          <div class="rounded-lg border border-border bg-muted/40 p-3">
            <p class="text-[11px] uppercase tracking-wider text-muted-foreground">Months</p>
            <p class="mt-1 text-xl font-bold">{service.stats.monthsJournaling}</p>
          </div>
        </div>
        <PixelHeatmap cells={writingHeatmap} maxValue={4} />
      </Card.Content>
    </Card.Root>
  </aside>
</div>

<AlertDialog.Root open={deletingEntry !== null} onOpenChange={(open) => { if (!open) deletingEntry = null; }}>
  <AlertDialog.Content>
    <AlertDialog.Title>Delete journal entry?</AlertDialog.Title>
    <AlertDialog.Description>
      This removes the reflection for {deletingEntry?.entryDate}. This action cannot be undone.
    </AlertDialog.Description>
    <div class="mt-5 flex justify-end gap-2">
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirmDelete}>Delete Entry</AlertDialog.Action>
    </div>
  </AlertDialog.Content>
</AlertDialog.Root>

<JournalQuickViewSheet
  bind:open={quickViewOpen}
  entry={quickViewEntry}
  moodScore={quickViewEntry ? (moodByDate[quickViewEntry.entryDate]?.moodScore ?? null) : null}
  onEdit={(entry) => service.openEdit(entry)}
/>

<JournalFormSheet />
