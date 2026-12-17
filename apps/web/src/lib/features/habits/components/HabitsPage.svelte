<script lang="ts">
  import { onMount } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import Flame from '@lucide/svelte/icons/flame';
  import Smile from '@lucide/svelte/icons/smile';
  import Zap from '@lucide/svelte/icons/zap';
  import Activity from '@lucide/svelte/icons/activity';
  import Heart from '@lucide/svelte/icons/heart';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Trophy from '@lucide/svelte/icons/trophy';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import * as Card from '@shared/ui/card';
  import { todayIsoDate } from '@shared/formatters/date';
  import { Button } from '@shared/ui/button';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { WELLBEING_TIMEFRAMES } from '../data_access/habits.model';
  import { HabitsService, setHabitsService } from '../data_access/habits.service.svelte';
  import HabitFormSheet from './HabitFormSheet.svelte';

  const workspace = getWorkspaceService();
  const service = setHabitsService(new HabitsService());
  const today = todayIsoDate();

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="ROUTINES & WELL-BEING"
  title="Habits & Mood"
  description="Double-click a cell to track, or Alt+Click to undo. Connect daily routines with mood, energy, and overwhelm."
>
  {#snippet actions()}
    <select
      value={service.timeframe}
      onchange={(event) => service.changeTimeframe(event.currentTarget.value)}
      class="h-10 rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Analytics timeframe"
    >
      {#each WELLBEING_TIMEFRAMES as tf}
        <option value={tf.value}>{tf.label}</option>
      {/each}
    </select>

    <Button variant="outline" onclick={() => (workspace.moodSheetOpen = true)}>
      <Smile class="size-4" />
      Log Mood
    </Button>

    <Button onclick={() => service.openCreate()}>
      <Plus class="size-4" />
      New Habit
    </Button>
  {/snippet}
</PageHeader>

{#if service.loading}
  <div class="space-y-6">
    <SkeletonGrid variant="kpi" />
    <SkeletonGrid variant="list" count={5} />
  </div>
{:else}
  {#if service.wellbeing && service.timeframe !== 'none'}
    <div class="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Mood Tracker</span>
            <Smile class="size-4 text-primary" />
          </div>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-2xl font-bold text-foreground">{service.wellbeing.moodAverage.toFixed(1)} / 5</span>
          <Badge variant={service.wellbeing.moodDeltaPercent >= 0 ? 'success' : 'destructive'}>
            {service.wellbeing.moodDeltaPercent >= 0 ? '+' : ''}{service.wellbeing.moodDeltaPercent}%
          </Badge>
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Your Energy</span>
            <Zap class="size-4 text-amber-400" />
          </div>
        </Card.Header>
        <Card.Content class="flex items-end justify-between">
          <span class="text-2xl font-bold text-foreground">{service.wellbeing.energyAverage.toFixed(1)} / 5</span>
          <Badge variant={service.wellbeing.energyDeltaPercent >= 0 ? 'success' : 'destructive'}>
            {service.wellbeing.energyDeltaPercent >= 0 ? '+' : ''}{service.wellbeing.energyDeltaPercent}%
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
          <span class="text-2xl font-bold text-foreground">{service.wellbeing.stressAverage.toFixed(1)} / 5</span>
          <Badge variant="secondary">
            {service.wellbeing.stressDeltaPercent >= 0 ? '+' : ''}{service.wellbeing.stressDeltaPercent}%
          </Badge>
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header class="pb-2">
          <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Common Emotions</span>
            <Heart class="size-4 text-pink-400" />
          </div>
        </Card.Header>
        <Card.Content class="flex flex-wrap gap-1.5">
          {#if service.wellbeing.topEmotions.length === 0}
            <span class="text-xs text-muted-foreground">No emotions logged yet</span>
          {:else}
            {#each service.wellbeing.topEmotions.slice(0, 4) as item}
              <Badge variant="outline">{item.emotion} ({item.count})</Badge>
            {/each}
          {/if}
        </Card.Content>
      </Card.Root>
    </div>
  {/if}

  {#if service.groups.every((g) => g.habits.length === 0)}
    <EmptyState
      icon={Flame}
      title="No habits tracked yet"
      description="Create daily or weekly habits to build visual streak chains."
    >
      {#snippet action()}
        <Button onclick={() => service.openCreate()}>
          <Plus class="size-4" />
          Create First Habit
        </Button>
      {/snippet}
    </EmptyState>
  {:else}
    <Card.Root class="overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead>
            <tr class="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <th class="px-4 py-3">
                <div class="flex items-center justify-between gap-2">
                  <span>Habit</span>
                  <div class="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onclick={() => service.shiftWindow(7)}
                      class="rounded p-1 hover:bg-accent hover:text-foreground"
                      aria-label="Previous dates"
                    >
                      <ChevronLeft class="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onclick={() => service.shiftWindow(-7)}
                      disabled={service.windowOffset === 0}
                      class="rounded p-1 hover:bg-accent hover:text-foreground disabled:opacity-40"
                      aria-label="Next dates"
                    >
                      <ChevronRight class="size-3.5" />
                    </button>
                  </div>
                </div>
              </th>
              {#each service.dates as date}
                {@const isToday = date === today}
                <th class="px-2 py-3 text-center {isToday ? 'bg-primary/15 text-primary' : ''}">
                  {date.slice(5)}
                </th>
              {/each}
              <th class="px-3 py-3 text-center">Best</th>
              <th class="px-3 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {#each service.groups as group}
              {#if group.habits.length > 0}
                <tr class="border-b border-border/60 bg-muted/20">
                  <td colspan={service.dates.length + 3} class="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {group.name}
                  </td>
                </tr>
                {#each group.habits as habit (habit.id)}
                  {@const swatch = getSwatchClasses(habit.color)}
                  <tr class="border-b border-border/50 transition-colors hover:bg-accent/30">
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2.5">
                        <span class="size-2.5 shrink-0 rounded-full {swatch.dotClass}"></span>
                        <div>
                          <p class="text-sm font-medium text-foreground">{habit.name}</p>
                          <p class="text-[11px] text-muted-foreground">Streak: {habit.currentStreak}</p>
                        </div>
                      </div>
                    </td>
                    {#each service.dates as date}
                      {@const entry = habit.logsByDate?.[date]}
                      {@const done = Boolean(entry && entry.count > 0 && entry.status !== 'skipped')}
                      {@const isToday = date === today}
                      <td class="px-1.5 py-2 text-center {isToday ? 'bg-primary/5' : ''}">
                        <button
                          type="button"
                          ondblclick={(event) => service.trackCell(habit, date, event.altKey)}
                          onclick={(event) => {
                            if (event.shiftKey || event.altKey) {
                              service.trackCell(habit, date, event.altKey);
                            }
                          }}
                          title="Double-click or Shift+Click to track; Alt+Click to undo"
                          class="mx-auto flex size-8 items-center justify-center rounded-lg border text-[11px] font-bold transition-all {done
                            ? `${swatch.bgClass} ${swatch.borderClass} ${swatch.textClass}`
                            : 'border-border/70 bg-background/60 text-muted-foreground hover:border-primary/40'}"
                        >
                          {#if done}
                            {habit.trackingMode === 'many_times' ? entry.count : habit.currentStreak || 1}
                          {/if}
                        </button>
                      </td>
                    {/each}
                    <td class="px-3 py-3 text-center">
                      <span class="inline-flex items-center gap-1 font-semibold text-foreground">
                        <Trophy class="size-3.5 text-amber-400" />
                        {habit.recordStreak}
                      </span>
                    </td>
                    <td class="px-3 py-3 text-right">
                      <div class="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onclick={() => service.openEdit(habit)} aria-label="Edit habit">
                          <Pencil class="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onclick={() => service.deleteHabit(habit.id)} aria-label="Delete habit">
                          <Trash2 class="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                {/each}
              {/if}
            {/each}
            <tr class="border-t border-border bg-muted/20">
              <td class="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Daily Mood
              </td>
              {#each service.dates as date}
                {@const isToday = date === today}
                <td class="px-1.5 py-2 text-center {isToday ? 'bg-primary/5' : ''}">
                  <button
                    type="button"
                    onclick={() => (workspace.moodSheetOpen = true)}
                    title="Log mood for {date}"
                    aria-label="Log mood for {date}"
                    class="mx-auto flex size-7 items-center justify-center rounded-full border border-border/70 bg-background text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    <Smile class="size-3.5" />
                  </button>
                </td>
              {/each}
              <td colspan="2"></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card.Root>
  {/if}
{/if}

<HabitFormSheet />
