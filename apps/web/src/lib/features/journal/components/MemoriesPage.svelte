<script lang="ts">
  import { onMount } from 'svelte';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import * as Card from '@shared/ui/card';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { formatJournalHeading } from '@shared/formatters/date';
  import { JournalService, setJournalService } from '../data_access/journal.service.svelte';

  const service = setJournalService(new JournalService());

  onMount(() => {
    service.loadMemories();
  });
</script>

<PageHeader
  eyebrow="HAPPY MEMORIES"
  title="Moments Worth Keeping"
  description="Cherished highlights captured across your daily journal entries."
  serif={true}
/>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if service.memories.length === 0}
  <EmptyState
    icon={Sparkles}
    title="No happy memories saved yet"
    description="Toggle 'Save to Happy Memories Log' on any journal entry to archive bright moments here."
  />
{:else}
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {#each service.memories as memory (memory.id)}
      <Card.Root>
        <Card.Header>
          <div class="flex items-center justify-between">
            <Badge variant="default">{memory.year}</Badge>
            <Sparkles class="size-4 text-primary" />
          </div>
          <p class="font-reflection mt-2 text-lg text-foreground">{formatJournalHeading(memory.entryDate)}</p>
        </Card.Header>
        <Card.Content>
          <p class="text-sm text-muted-foreground">{memory.happyMemoryExcerpt || memory.content}</p>
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}
