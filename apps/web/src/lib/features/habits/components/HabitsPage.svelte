<script lang="ts">
  import { onMount } from 'svelte';
  import { MotionButton, MotionDiv } from '@humanspeak/svelte-motion';
  import Check from '@lucide/svelte/icons/check';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Flame from '@lucide/svelte/icons/flame';
  import FolderPlus from '@lucide/svelte/icons/folder-plus';
  import Minus from '@lucide/svelte/icons/minus';
  import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Smile from '@lucide/svelte/icons/smile';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Trophy from '@lucide/svelte/icons/trophy';
  import Undo2 from '@lucide/svelte/icons/undo-2';
  import FaceHeart from 'pulsoicon-svelte/icons/face-heart';
  import FaceNeutral from 'pulsoicon-svelte/icons/face-neutral';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { TrendAreaChart, type TrendSeries } from '@shared/charts';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import { getEmotionReaction, getScaleReaction } from '@shared/components/mood-reactions';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { todayIsoDate } from '@shared/formatters/date';
  import { SPRINGS, staggerTransition } from '@shared/motion';
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import * as DropdownMenu from '@shared/ui/dropdown-menu';
  import { WELLBEING_TIMEFRAMES, type HabitItem } from '../data_access/habits.model';
  import { HabitsService, setHabitsService } from '../data_access/habits.service.svelte';
  import HabitFormSheet from './HabitFormSheet.svelte';
  import HabitGroupFormSheet from './HabitGroupFormSheet.svelte';

  const workspace = getWorkspaceService();
  const service = setHabitsService(new HabitsService());
  const today = todayIsoDate();

  let deletingHabit = $state<HabitItem | null>(null);

  const timeframeOptions = WELLBEING_TIMEFRAMES.map((item) => ({
    value: item.value,
    label: item.label
  }));

  const miniTrendSeries = $derived.by<TrendSeries[]>(() => {
    const pts = service.wellbeing?.currentSeries ?? [];
    if (pts.length === 0) return [];
    return [
      { id: 'mood', label: 'Mood', color: '#3b82f6', values: pts.map((pt) => pt.mood) },
      { id: 'energy', label: 'Energy', color: '#10b981', values: pts.map((pt) => pt.energy) },
      { id: 'stress', label: 'Stress', color: '#f59e0b', values: pts.map((pt) => pt.stress) }
    ];
  });

  const miniTrendLabels = $derived(
    (service.wellbeing?.currentSeries ?? []).map((pt) => pt.date)
  );

  /**
  - @author arefin
  - @description Handles pointer clicks on matrix cells while keeping desktop double-click tracking crisp
  */
  function handleCellClick(event: MouseEvent, habit: HabitItem, date: string): void {
    const pointerType = (event as PointerEvent).pointerType;
    if (event.shiftKey || event.altKey) {
      service.trackCell(habit, date, event.altKey);
    } else if (pointerType === 'touch') {
      service.trackCell(habit, date, false);
    }
  }

  /**
  - @author arefin
  - @description Maps a numeric mood score (1-5) into high-contrast pill tone classes
  */
  function moodPillClass(score: number | null | undefined): string {
    if (!score) return 'border-border/70 bg-background text-muted-foreground';
    if (score >= 4) return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400';
    if (score === 3) return 'border-amber-500/40 bg-amber-500/15 text-amber-400';
    return 'border-rose-500/40 bg-rose-500/15 text-rose-400';
  }

  /**
  - @author arefin
  - @description Confirms permanent deletion of the selected habit definition
  */
  async function confirmHabitDelete(): Promise<void> {
    if (!deletingHabit) return;
    const id = deletingHabit.id;
    deletingHabit = null;
    await service.deleteHabit(id);
  }

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="ROUTINES & WELL-BEING"
  title="Habits & Mood"
  description="Double-click a cell to track, tap on touch devices, or use Alt+Click to undo."
>
  {#snippet actions()}
    <div class="w-40">
      <SelectField
        value={service.timeframe}
        options={timeframeOptions}
        aria-label="Analytics timeframe"
        onValueChange={(next) => service.changeTimeframe(next)}
      />
    </div>

    <Button variant="outline" onclick={() => service.openCreateGroup()}>
      <FolderPlus class="size-4" />
      <span class="hidden sm:inline">Group</span>
    </Button>

    <Button variant="outline" onclick={() => workspace.openMoodSheet()}>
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
    {@const moodMeta = getScaleReaction('mood', service.wellbeing.moodAverage)}
    {@const energyMeta = getScaleReaction('energy', service.wellbeing.energyAverage)}
    {@const stressMeta = getScaleReaction('stress', service.wellbeing.stressAverage)}
    {@const MoodFace = moodMeta.icon}
    {@const EnergyFace = energyMeta.icon}
    {@const StressFace = stressMeta.icon}
    <div class="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <MotionDiv initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(0)}>
        <Card.Root>
          <Card.Header class="pb-2">
            <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Mood Tracker</span>
              <span class="flex size-7 items-center justify-center rounded-lg {moodMeta.glowClass} {moodMeta.iconColorClass}">
                <MoodFace size={18} solid={true} />
              </span>
            </div>
          </Card.Header>
          <Card.Content class="flex items-end justify-between">
            <span class="text-2xl font-bold text-foreground">{service.wellbeing.moodAverage.toFixed(1)} / 5</span>
            <Badge variant={service.wellbeing.moodDeltaPercent >= 0 ? 'success' : 'destructive'}>
              {service.wellbeing.moodDeltaPercent >= 0 ? '+' : ''}{service.wellbeing.moodDeltaPercent}%
            </Badge>
          </Card.Content>
        </Card.Root>
      </MotionDiv>

      <MotionDiv initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(1)}>
        <Card.Root>
          <Card.Header class="pb-2">
            <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Your Energy</span>
              <span class="flex size-7 items-center justify-center rounded-lg {energyMeta.glowClass} {energyMeta.iconColorClass}">
                <EnergyFace size={18} solid={true} />
              </span>
            </div>
          </Card.Header>
          <Card.Content class="flex items-end justify-between">
            <span class="text-2xl font-bold text-foreground">{service.wellbeing.energyAverage.toFixed(1)} / 5</span>
            <Badge variant={service.wellbeing.energyDeltaPercent >= 0 ? 'success' : 'destructive'}>
              {service.wellbeing.energyDeltaPercent >= 0 ? '+' : ''}{service.wellbeing.energyDeltaPercent}%
            </Badge>
          </Card.Content>
        </Card.Root>
      </MotionDiv>

      <MotionDiv initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(2)}>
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
            <span class="text-2xl font-bold text-foreground">{service.wellbeing.stressAverage.toFixed(1)} / 5</span>
            <Badge variant="secondary">
              {service.wellbeing.stressDeltaPercent >= 0 ? '+' : ''}{service.wellbeing.stressDeltaPercent}%
            </Badge>
          </Card.Content>
        </Card.Root>
      </MotionDiv>

      <MotionDiv initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={staggerTransition(3)}>
        <Card.Root>
          <Card.Header class="pb-2">
            <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Common Emotions</span>
              <span class="flex size-7 items-center justify-center rounded-lg bg-pink-500/15 text-pink-400">
                <FaceHeart size={18} solid={true} />
              </span>
            </div>
          </Card.Header>
          <Card.Content class="flex flex-wrap gap-1.5">
            {#if service.wellbeing.topEmotions.length === 0}
              <span class="text-xs text-muted-foreground">No emotions logged yet</span>
            {:else}
              {#each service.wellbeing.topEmotions.slice(0, 4) as item}
                {@const itemMeta = getEmotionReaction(item.emotion)}
                {@const ItemIcon = itemMeta.icon}
                <Badge variant="outline" class="gap-1">
                  <span class={itemMeta.tone}>
                    <ItemIcon size={13} solid={false} />
                  </span>
                  {item.emotion} ({item.count})
                </Badge>
              {/each}
            {/if}
          </Card.Content>
        </Card.Root>
      </MotionDiv>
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
        <table class="w-full min-w-[700px] border-collapse text-left text-xs">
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
                    <div class="flex items-center justify-between gap-2">
                      <span>{group.name}</span>
                      {#if group.id}
                        <button
                          type="button"
                          onclick={() => service.openEditGroup(group)}
                          class="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                          aria-label="Edit habit group"
                          title="Rename group"
                        >
                          <Pencil class="size-3" />
                        </button>
                      {/if}
                    </div>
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
                          <p class="text-[11px] text-muted-foreground">
                            Streak: {habit.currentStreak}
                            {habit.period === 'weekly' ? ' · Weekly' : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    {#each service.dates as date}
                      {@const entry = habit.logsByDate?.[date]}
                      {@const skipped = entry?.status === 'skipped'}
                      {@const done = Boolean(entry && entry.count > 0 && !skipped)}
                      {@const isToday = date === today}
                      <td class="px-1.5 py-2 text-center {isToday ? 'bg-primary/5' : ''}">
                        <MotionButton
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          transition={SPRINGS.snappy}
                          ondblclick={(event: MouseEvent) => service.trackCell(habit, date, event.altKey)}
                          onclick={(event: MouseEvent) => handleCellClick(event, habit, date)}
                          title="Double-click or Shift+Click to track; Alt+Click to undo"
                          class="mx-auto flex size-8 items-center justify-center rounded-lg border text-[11px] font-bold transition-colors {done
                            ? `${swatch.bgClass} ${swatch.borderClass} ${swatch.textClass}`
                            : skipped
                              ? 'border-border bg-muted text-muted-foreground'
                              : 'border-border/70 bg-background/60 text-muted-foreground hover:border-primary/40'}"
                        >
                          {#if done}
                            {#if habit.trackingMode === 'many_times'}
                              {entry.count}
                            {:else}
                              <Check class="size-3.5" />
                            {/if}
                          {:else if skipped}
                            <Minus class="size-3" />
                          {/if}
                        </MotionButton>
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
                        <Button
                          variant="ghost"
                          size="sm"
                          onclick={() => service.trackCell(habit, today, false)}
                          title="Track today"
                          aria-label="Track today"
                        >
                          <Check class="size-3.5 text-primary" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onclick={() => service.openEdit(habit)}
                          aria-label="Edit habit"
                        >
                          <Pencil class="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onclick={() => (deletingHabit = habit)}
                          aria-label="Delete habit"
                        >
                          <Trash2 class="size-3.5 text-destructive" />
                        </Button>
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger>
                            {#snippet child({ props })}
                              <Button {...props} variant="ghost" size="sm" aria-label="More habit actions">
                                <MoreHorizontal class="size-3.5" />
                              </Button>
                            {/snippet}
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Content align="end">
                            <DropdownMenu.Item onSelect={() => service.trackCell(habit, today, false, { skip: true })}>
                              <Minus class="mr-2 size-3.5" />
                              Skip Today
                            </DropdownMenu.Item>
                            <DropdownMenu.Item onSelect={() => service.trackCell(habit, today, true)}>
                              <Undo2 class="mr-2 size-3.5" />
                              Undo Today
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Root>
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
                {@const dayMood = service.wellbeingByDate[date]}
                {@const dayReaction = dayMood?.moodScore ? getScaleReaction('mood', dayMood.moodScore) : null}
                <td class="px-1.5 py-2 text-center {isToday ? 'bg-primary/5' : ''}">
                  <MotionButton
                    type="button"
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.92 }}
                    transition={SPRINGS.snappy}
                    onclick={() => workspace.openMoodSheet(date)}
                    title={dayMood?.moodScore && dayReaction
                      ? `${date}: Mood ${dayMood.moodScore}/5 (${dayReaction.label})`
                      : `Log mood for ${date}`}
                    aria-label="Log mood for {date}"
                    class="mx-auto flex size-7 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors hover:border-primary {moodPillClass(dayMood?.moodScore)}"
                  >
                    {#if dayReaction}
                      {@const DayEmoji = dayReaction.icon}
                      <DayEmoji size={16} solid={true} />
                    {:else}
                      <FaceNeutral size={15} solid={false} />
                    {/if}
                  </MotionButton>
                </td>
              {/each}
              <td colspan="2"></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card.Root>
  {/if}

  {#if miniTrendSeries.length > 0 && service.timeframe !== 'none'}
    <Card.Root class="mt-6">
      <Card.Header class="pb-2">
        <Card.Title class="text-sm">Well-Being Trajectory</Card.Title>
        <Card.Description class="text-xs">
          Compare Mood, Energy, and Stress alongside your Habit completion cadence.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <TrendAreaChart labels={miniTrendLabels} series={miniTrendSeries} height={175} min={1} max={5} />
      </Card.Content>
    </Card.Root>
  {/if}
{/if}

<AlertDialog.Root open={deletingHabit !== null} onOpenChange={(open) => { if (!open) deletingHabit = null; }}>
  <AlertDialog.Content>
    <AlertDialog.Title>Delete habit "{deletingHabit?.name}"?</AlertDialog.Title>
    <AlertDialog.Description>
      Your historical habit streaks and completion history for this habit will be permanently deleted.
    </AlertDialog.Description>
    <div class="mt-5 flex justify-end gap-2">
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirmHabitDelete}>Delete Habit</AlertDialog.Action>
    </div>
  </AlertDialog.Content>
</AlertDialog.Root>

<HabitFormSheet />
<HabitGroupFormSheet />
