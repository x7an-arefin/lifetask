<script lang="ts">
  import { onMount } from 'svelte';
  import Smile from '@lucide/svelte/icons/smile';
  import Zap from '@lucide/svelte/icons/zap';
  import Activity from '@lucide/svelte/icons/activity';
  import Heart from '@lucide/svelte/icons/heart';
  import Plus from '@lucide/svelte/icons/plus';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { habitsApiService } from '@features/habits/data_access/habits-api.service';
  import { WELLBEING_TIMEFRAMES, type WellbeingSummary } from '@features/habits/data_access/habits.model';

  const workspace = getWorkspaceService();
  let timeframe = $state('last_30_days');
  let loading = $state(true);
  let summary = $state<WellbeingSummary | null>(null);

  /**
  - @author arefin
  - @description Loads mood, energy, stress, and emotion analytics for the selected window
  */
  async function loadSummary(): Promise<void> {
    loading = true;
    summary = await habitsApiService.getWellbeingSummary(timeframe).catch(() => null);
    loading = false;
  }

  onMount(() => {
    loadSummary();
  });
</script>

<PageHeader
  eyebrow="MENTAL WELL-BEING"
  title="Mood & Energy Analytics"
  description="Single daily reflection model synchronized with your Journal entries and Habit streaks."
>
  {#snippet actions()}
    <select
      bind:value={timeframe}
      onchange={loadSummary}
      class="h-10 rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {#each WELLBEING_TIMEFRAMES.filter((item) => item.value !== 'none') as tf}
        <option value={tf.value}>{tf.label}</option>
      {/each}
    </select>
    <Button onclick={() => (workspace.moodSheetOpen = true)}>
      <Plus class="size-4" />
      Log Today's Mood
    </Button>
  {/snippet}
</PageHeader>

{#if loading}
  <SkeletonGrid variant="kpi" />
{:else if summary}
  <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
    <Card.Root>
      <Card.Header class="pb-2">
        <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Mood Average</span>
          <Smile class="size-4 text-primary" />
        </div>
      </Card.Header>
      <Card.Content class="flex items-end justify-between">
        <span class="text-3xl font-bold">{summary.moodAverage.toFixed(1)} / 5</span>
        <Badge variant={summary.moodDeltaPercent >= 0 ? 'success' : 'destructive'}>
          {summary.moodDeltaPercent >= 0 ? '+' : ''}{summary.moodDeltaPercent}%
        </Badge>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Energy Average</span>
          <Zap class="size-4 text-amber-400" />
        </div>
      </Card.Header>
      <Card.Content class="flex items-end justify-between">
        <span class="text-3xl font-bold">{summary.energyAverage.toFixed(1)} / 5</span>
        <Badge variant={summary.energyDeltaPercent >= 0 ? 'success' : 'destructive'}>
          {summary.energyDeltaPercent >= 0 ? '+' : ''}{summary.energyDeltaPercent}%
        </Badge>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Overwhelm / Stress</span>
          <Activity class="size-4 text-rose-400" />
        </div>
      </Card.Header>
      <Card.Content class="flex items-end justify-between">
        <span class="text-3xl font-bold">{summary.stressAverage.toFixed(1)} / 5</span>
        <Badge variant="secondary">
          {summary.stressDeltaPercent >= 0 ? '+' : ''}{summary.stressDeltaPercent}%
        </Badge>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Top Emotions</span>
          <Heart class="size-4 text-pink-400" />
        </div>
      </Card.Header>
      <Card.Content class="flex flex-wrap gap-1.5">
        {#if summary.topEmotions.length === 0}
          <span class="text-xs text-muted-foreground">No emotions logged yet</span>
        {:else}
          {#each summary.topEmotions as item}
            <Badge variant="outline">{item.emotion} ({item.count})</Badge>
          {/each}
        {/if}
      </Card.Content>
    </Card.Root>
  </div>
{/if}
