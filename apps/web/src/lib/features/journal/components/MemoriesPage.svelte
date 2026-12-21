<script lang="ts">
  import { onMount } from 'svelte';
  import Eye from '@lucide/svelte/icons/eye';
  import Search from '@lucide/svelte/icons/search';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { formatJournalHeading } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { Input } from '@shared/ui/input';
  import type { JournalEntryItem } from '../data_access/journal.model';
  import { JournalService, setJournalService } from '../data_access/journal.service.svelte';
  import JournalQuickViewSheet from './JournalQuickViewSheet.svelte';

  const service = setJournalService(new JournalService());
  let search = $state('');
  let quickViewOpen = $state(false);
  let quickViewMemory = $state<JournalEntryItem | null>(null);

  const visibleMemories = $derived.by(() => {
    const q = search.trim().toLowerCase();
    if (!q) return service.memories;
    return service.memories.filter(
      (m) =>
        (m.happyMemoryExcerpt ?? '').toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        m.entryDate.includes(q)
    );
  });

  onMount(() => {
    service.loadMemories();
  });
</script>

<PageHeader
  eyebrow="HAPPY MEMORIES"
  title="Moments Worth Keeping"
  description="Cherished highlights captured across your daily journal entries."
  serif={true}
>
  {#snippet actions()}
    <div class="relative w-full sm:w-56">
      <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input bind:value={search} placeholder="Search memories..." class="pl-9" />
    </div>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if visibleMemories.length === 0}
  <EmptyState
    icon={Sparkles}
    title="No happy memories saved yet"
    description="Toggle 'Save to Happy Memories Log' on any journal entry to archive bright moments here."
  />
{:else}
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {#each visibleMemories as memory (memory.id)}
      <Card.Root>
        <Card.Header>
          <div class="flex items-center justify-between gap-2">
            <Badge variant="default">{memory.year}</Badge>
            <div class="flex items-center gap-1">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Quick view memory"
                onclick={() => {
                  quickViewMemory = memory;
                  quickViewOpen = true;
                }}
              >
                <Eye class="size-3.5" />
              </Button>
              <Sparkles class="size-4 text-primary" />
            </div>
          </div>
          <p class="font-reflection mt-2 text-lg text-foreground">{formatJournalHeading(memory.entryDate)}</p>
        </Card.Header>
        <Card.Content>
          <RichTextPreview
            content={memory.happyMemoryExcerpt || memory.content}
            serif={true}
            class="text-sm text-muted-foreground"
          />
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}

<JournalQuickViewSheet bind:open={quickViewOpen} entry={quickViewMemory} />
