<script lang="ts">
  import { onMount } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Flame from '@lucide/svelte/icons/flame';
  import LayoutTemplate from '@lucide/svelte/icons/layout-template';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { formatJournalHeading, formatMonthHeading } from '@shared/formatters/date';
  import { JournalService, setJournalService } from '../data_access/journal.service.svelte';
  import JournalFormSheet from './JournalFormSheet.svelte';

  const service = setJournalService(new JournalService());

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="PRIVATE REFLECTION"
  title="Journal"
  description="Chronological reflection stream with customizable templates and Happy Memories."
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
              <Card.Root>
                <Card.Header class="pb-3">
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <p class="font-reflection text-xl text-foreground">
                        {formatJournalHeading(entry.entryDate)}
                      </p>
                      {#if entry.title}
                        <p class="mt-0.5 text-sm font-medium text-muted-foreground">{entry.title}</p>
                      {/if}
                    </div>
                    <div class="flex items-center gap-1">
                      {#if entry.isHappyMemory}
                        <Badge variant="default">
                          <Sparkles class="size-3" />
                          Memory
                        </Badge>
                      {/if}
                      <Button size="sm" variant="ghost" onclick={() => service.openEdit(entry)} aria-label="Edit entry">
                        <Pencil class="size-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onclick={() => service.deleteEntry(entry.id)} aria-label="Delete entry">
                        <Trash2 class="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </Card.Header>
                <Card.Content>
                  <p class="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{entry.content}</p>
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
      <Card.Header>
        <Card.Title class="text-sm">Journaling Telemetry</Card.Title>
      </Card.Header>
      <Card.Content class="grid grid-cols-2 gap-3">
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
      </Card.Content>
    </Card.Root>
  </aside>
</div>

<JournalFormSheet />
