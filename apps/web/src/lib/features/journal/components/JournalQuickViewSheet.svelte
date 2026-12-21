<script lang="ts">
  import Pencil from '@lucide/svelte/icons/pencil';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import DetailSheet from '@shared/components/DetailSheet.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { formatJournalHeading } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import type { JournalEntryItem } from '../data_access/journal.model';

  let {
    open = $bindable(false),
    entry,
    moodScore = null,
    onEdit
  }: {
    open?: boolean;
    entry: JournalEntryItem | null;
    moodScore?: number | null;
    onEdit?: (entry: JournalEntryItem) => void;
  } = $props();
</script>

<DetailSheet
  bind:open
  title={entry ? entry.title || formatJournalHeading(entry.entryDate) : 'Journal Reflection'}
  description={entry ? formatJournalHeading(entry.entryDate) : ''}
>
  {#snippet headerBadge()}
    {#if moodScore}
      <Badge variant="outline">Mood {moodScore}/5</Badge>
    {/if}
    {#if entry?.isHappyMemory}
      <Badge variant="default">
        <Sparkles class="size-3" />
        Happy Memory
      </Badge>
    {/if}
  {/snippet}

  {#if entry}
    {#if entry.happyMemoryExcerpt}
      <div class="rounded-xl border border-primary/35 bg-primary/5 p-4">
        <p class="text-[11px] font-semibold uppercase tracking-wider text-primary">Highlighted Memory</p>
        <p class="font-reflection mt-1 text-base text-foreground">{entry.happyMemoryExcerpt}</p>
      </div>
    {/if}

    <div class="rounded-xl border border-border/70 bg-background/50 p-5">
      <RichTextPreview content={entry.content} serif={true} />
    </div>
  {/if}

  {#snippet footer()}
    <Button type="button" variant="outline" class="min-h-10" onclick={() => (open = false)}>Close</Button>
    {#if entry && onEdit}
      <Button
        type="button"
        class="min-h-10"
        onclick={() => {
          const target = entry;
          open = false;
          onEdit(target);
        }}
      >
        <Pencil class="size-4" />
        Edit Entry
      </Button>
    {/if}
  {/snippet}
</DetailSheet>
