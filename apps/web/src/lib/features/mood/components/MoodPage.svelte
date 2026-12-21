<script lang="ts">
  import { onMount } from 'svelte';
  import { MotionDiv } from '@humanspeak/svelte-motion';
  import Plus from '@lucide/svelte/icons/plus';
  import FaceHeart from 'pulsoicon-svelte/icons/face-heart';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { habitsApiService } from '@features/habits/data_access/habits-api.service';
  import {
    WELLBEING_TIMEFRAMES,
    type WellbeingCheckinItem,
    type WellbeingSummary
  } from '@features/habits/data_access/habits.model';
  import {
    PixelHeatmap,
    SparklineBar,
    TrendAreaChart,
    type HeatmapCell,
    type SparklineBarItem,
    type TrendSeries
  } from '@shared/charts';
  import { getEmotionReaction, getScaleReaction } from '@shared/components/mood-reactions';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { staggerTransition } from '@shared/motion';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';

  const workspace = getWorkspaceService();
  let timeframe = $state('last_30_days');
  let loading = $state(true);
  let summary = $state<WellbeingSummary | null>(null);
  let checkins = $state<WellbeingCheckinItem[]>([]);

  const timeframeOptions = WELLBEING_TIMEFRAMES.filter((item) => item.value !== 'none').map(
    (item) => ({ value: item.value, label: item.label })
  );

  /**
  - @author arefin
  - @description Safely parses stored emotion slug JSON into an array of readable strings
  */
  function parseEmotions(rawJson: string | null): string[] {
    if (!rawJson) return [];
    try {
      const parsed = JSON.parse(rawJson);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  /**
  - @author arefin
  - @description Loads well-being analytics summary alongside client-decrypted check-in records
  */
  async function loadSummary(): Promise<void> {
    loading = true;
    try {
      const [nextSummary, rows] = await Promise.all([
        habitsApiService.getWellbeingSummary(timeframe).catch(() => null),
        habitsApiService.listWellbeingCheckins(100).catch(() => [])
      ]);
      summary = nextSummary;
      checkins = [...rows].sort((a, b) => b.checkinDate.localeCompare(a.checkinDate));
    } finally {
      loading = false;
    }
  }

  const orderedSeries = $derived.by(() => {
    if (summary && summary.currentSeries.length > 0) {
      return summary.currentSeries;
    }
    return [...checkins]
      .sort((a, b) => a.checkinDate.localeCompare(b.checkinDate))
      .map((item) => ({
        date: item.checkinDate,
        mood: item.moodScore,
        energy: item.energyScore,
        stress: item.stressScore
      }));
  });

  const trendLabels = $derived(orderedSeries.map((pt) => pt.date));

  const trendSeries = $derived<TrendSeries[]>([
    { id: 'mood', label: 'Mood', color: '#3b82f6', values: orderedSeries.map((pt) => pt.mood) },
    { id: 'energy', label: 'Energy', color: '#10b981', values: orderedSeries.map((pt) => pt.energy) },
    { id: 'stress', label: 'Stress', color: '#f59e0b', values: orderedSeries.map((pt) => pt.stress) }
  ]);

  const previousTrendSeries = $derived.by(() => {
    const prev = summary?.previousSeries ?? [];
    if (prev.length === 0) return [];
    return [
      { id: 'prev-mood', color: '#3b82f6', values: prev.map((pt) => pt.mood) },
      { id: 'prev-energy', color: '#10b981', values: prev.map((pt) => pt.energy) }
    ];
  });

  const emotionItems = $derived.by<SparklineBarItem[]>(() => {
    if (summary && summary.topEmotions.length > 0) {
      return summary.topEmotions.map((item) => ({
        label: item.emotion,
        count: item.count,
        colorClass: 'bg-primary'
      }));
    }
    const counts = new Map<string, number>();
    for (const row of checkins) {
      for (const slug of parseEmotions(row.emotionsJson)) {
        counts.set(slug, (counts.get(slug) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([label, count]) => ({ label, count, colorClass: 'bg-primary' }));
  });

  const heatmapCells = $derived.by<HeatmapCell[]>(() => {
    const byDate = new Map(checkins.map((row) => [row.checkinDate, row]));
    const today = new Date();
    const list: HeatmapCell[] = [];
    for (let offset = 83; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(d.getDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      const row = byDate.get(iso);
      const score = row?.moodScore ?? 0;
      list.push({
        date: iso,
        value: score,
        label: row
          ? `${iso} · Mood ${row.moodScore ?? '—'}/5 · Energy ${row.energyScore ?? '—'}/5`
          : `${iso} · No check-in`
      });
    }
    return list;
  });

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
    <div class="w-44">
      <SelectField
        bind:value={timeframe}
        options={timeframeOptions}
        aria-label="Analytics timeframe"
        onValueChange={() => loadSummary()}
      />
    </div>
    <Button onclick={() => workspace.openMoodSheet()}>
      <Plus class="size-4" />
      Log Today's Mood
    </Button>
  {/snippet}
</PageHeader>

{#if loading}
  <SkeletonGrid variant="kpi" />
{:else if summary}
  {@const moodMeta = getScaleReaction('mood', summary.moodAverage)}
  {@const energyMeta = getScaleReaction('energy', summary.energyAverage)}
  {@const stressMeta = getScaleReaction('stress', summary.stressAverage)}
  {@const MoodFace = moodMeta.icon}
  {@const EnergyFace = energyMeta.icon}
  {@const StressFace = stressMeta.icon}
  <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
    <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(0)}>
      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Mood Average</span>
            <span class="flex size-7 items-center justify-center rounded-lg {moodMeta.glowClass} {moodMeta.iconColorClass}">
              <MoodFace size={18} solid={true} />
            </span>
          </div>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-3xl font-bold">{summary.moodAverage.toFixed(1)} / 5</span>
          <Badge variant={summary.moodDeltaPercent >= 0 ? 'success' : 'destructive'}>
            {summary.moodDeltaPercent >= 0 ? '+' : ''}{summary.moodDeltaPercent}%
          </Badge>
        </Card.Content>
      </Card.Root>
    </MotionDiv>

    <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(1)}>
      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Energy Average</span>
            <span class="flex size-7 items-center justify-center rounded-lg {energyMeta.glowClass} {energyMeta.iconColorClass}">
              <EnergyFace size={18} solid={true} />
            </span>
          </div>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-3xl font-bold">{summary.energyAverage.toFixed(1)} / 5</span>
          <Badge variant={summary.energyDeltaPercent >= 0 ? 'success' : 'destructive'}>
            {summary.energyDeltaPercent >= 0 ? '+' : ''}{summary.energyDeltaPercent}%
          </Badge>
        </Card.Content>
      </Card.Root>
    </MotionDiv>

    <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(2)}>
      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Overwhelm / Stress</span>
            <span class="flex size-7 items-center justify-center rounded-lg {stressMeta.glowClass} {stressMeta.iconColorClass}">
              <StressFace size={18} solid={true} />
            </span>
          </div>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-3xl font-bold">{summary.stressAverage.toFixed(1)} / 5</span>
          <Badge variant="secondary">
            {summary.stressDeltaPercent >= 0 ? '+' : ''}{summary.stressDeltaPercent}%
          </Badge>
        </Card.Content>
      </Card.Root>
    </MotionDiv>

    <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(3)}>
      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Check-ins Logged</span>
            <span class="flex size-7 items-center justify-center rounded-lg bg-pink-500/15 text-pink-400">
              <FaceHeart size={18} solid={true} />
            </span>
          </div>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-3xl font-bold">{orderedSeries.length}</span>
          <Badge variant="outline">{emotionItems.length} emotion tags</Badge>
        </Card.Content>
      </Card.Root>
    </MotionDiv>
  </div>

  <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
    <Card.Root class="lg:col-span-2">
      <Card.Header class="pb-2">
        <Card.Title class="text-sm">Mood, Energy & Stress Trajectory</Card.Title>
        <Card.Description class="text-xs">
          Hover over any day column to compare current metrics against the prior window.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        {#if trendLabels.length === 0}
          <p class="py-10 text-center text-sm text-muted-foreground">
            Log your first daily check-in to plot mood trends.
          </p>
        {:else}
          <TrendAreaChart
            labels={trendLabels}
            series={trendSeries}
            previousSeries={previousTrendSeries}
            min={1}
            max={5}
          />
        {/if}
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm">Most Frequent Emotions</Card.Title>
        <Card.Description class="text-xs">
          Client-decrypted emotional resonance across check-ins.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <SparklineBar items={emotionItems} emptyText="No emotions tagged yet." />
      </Card.Content>
    </Card.Root>
  </div>

  <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm">84-Day Mood Cadence</Card.Title>
        <Card.Description class="text-xs">Twelve weeks of daily emotional check-ins.</Card.Description>
      </Card.Header>
      <Card.Content>
        <PixelHeatmap cells={heatmapCells} maxValue={5} />
      </Card.Content>
    </Card.Root>

    <Card.Root class="lg:col-span-2">
      <Card.Header class="pb-2">
        <Card.Title class="text-sm">Recent Reflections</Card.Title>
      </Card.Header>
      <Card.Content class="space-y-3">
        {#if checkins.length === 0}
          <p class="py-6 text-center text-sm text-muted-foreground">No reflection notes recorded yet.</p>
        {:else}
          {#each checkins.slice(0, 6) as entry, idx (entry.id)}
            {@const tags = parseEmotions(entry.emotionsJson)}
            {@const entryMoodMeta = getScaleReaction('mood', entry.moodScore)}
            {@const EntryMoodIcon = entryMoodMeta.icon}
            <MotionDiv
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={staggerTransition(idx)}
              class="rounded-xl border border-border bg-background/60 p-3.5"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="flex size-7 items-center justify-center rounded-lg {entryMoodMeta.glowClass} {entryMoodMeta.iconColorClass}">
                    <EntryMoodIcon size={16} solid={Boolean(entry.moodScore)} />
                  </span>
                  <span class="text-xs font-semibold text-foreground">{entry.checkinDate}</span>
                  <Badge variant="secondary">Mood {entry.moodScore ?? '—'}</Badge>
                  <Badge variant="outline">Energy {entry.energyScore ?? '—'}</Badge>
                  <Badge variant="outline">Stress {entry.stressScore ?? '—'}</Badge>
                </div>
                <Button size="sm" variant="ghost" onclick={() => workspace.openMoodSheet(entry.checkinDate)}>
                  Edit
                </Button>
              </div>
              {#if tags.length > 0}
                <div class="mt-2 flex flex-wrap gap-1.5">
                  {#each tags as tag}
                    {@const tagMeta = getEmotionReaction(tag)}
                    {@const TagIcon = tagMeta.icon}
                    <Badge variant="outline" class="gap-1 text-[11px]">
                      <span class={tagMeta.tone}>
                        <TagIcon size={13} solid={false} />
                      </span>
                      {tag}
                    </Badge>
                  {/each}
                </div>
              {/if}
              {#if entry.note}
                <div class="mt-2">
                  <RichTextPreview content={entry.note} serif={true} class="text-sm" />
                </div>
              {/if}
            </MotionDiv>
          {/each}
        {/if}
      </Card.Content>
    </Card.Root>
  </div>
{/if}
