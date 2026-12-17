<script lang="ts">
  import { onMount } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import Target from '@lucide/svelte/icons/target';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Calendar from '@lucide/svelte/icons/calendar';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Badge } from '@shared/ui/badge';
  import { Progress } from '@shared/ui/progress';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { formatShortDate } from '@shared/formatters/date';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { GoalsService, setGoalsService } from '../data_access/goals.service.svelte';
  import GoalFormSheet from './GoalFormSheet.svelte';

  const service = setGoalsService(new GoalsService());

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="OUTCOMES & MILESTONES"
  title="Goals"
  description="Track multi-step projects with live completion bars and safe task lifecycle controls."
>
  {#snippet actions()}
    <select
      bind:value={service.selectedAreaId}
      class="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Filter goals by area"
    >
      <option value="">All areas</option>
      {#each service.areas as area (area.id)}
        <option value={area.id}>{area.name}</option>
      {/each}
    </select>
    <Button onclick={() => service.openCreate()} disabled={service.areas.length === 0}>
      <Plus class="size-4" />
      New Goal
    </Button>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if service.filteredItems.length === 0}
  <EmptyState
    icon={Target}
    title="No goals yet"
    description="Group related tasks into a Goal to track visual progress toward meaningful outcomes."
  >
    {#snippet action()}
      <Button onclick={() => service.openCreate()} disabled={service.areas.length === 0}>
        <Plus class="size-4" />
        Create Goal
      </Button>
    {/snippet}
  </EmptyState>
{:else}
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {#each service.filteredItems as goal (goal.id)}
      {@const swatch = getSwatchClasses(goal.color)}
      {@const areaName = service.areas.find((a) => a.id === goal.areaId)?.name ?? 'Area'}
      <Card.Root class="flex flex-col justify-between transition-colors hover:border-primary/40">
        <Card.Header>
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="size-2.5 rounded-full {swatch.dotClass}"></span>
              <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{areaName}</span>
            </div>
            <Badge variant={goal.status === 'completed' ? 'success' : 'secondary'}>{goal.status}</Badge>
          </div>
          <Card.Title class="mt-2">{goal.title}</Card.Title>
          {#if goal.description}
            <p class="mt-1 line-clamp-2 text-xs text-muted-foreground">{goal.description}</p>
          {/if}
        </Card.Header>
        <Card.Content class="flex flex-col gap-3">
          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs text-muted-foreground">
              <span>{goal.completedTasks} / {goal.totalTasks} tasks</span>
              <span class="font-semibold text-foreground">{goal.progressPercent}%</span>
            </div>
            <Progress value={goal.progressPercent} />
          </div>
          <div class="flex items-center justify-between pt-1">
            {#if goal.dueDate}
              <span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar class="size-3.5" />
                {formatShortDate(goal.dueDate)}
              </span>
            {:else}
              <span class="text-xs text-muted-foreground">No due date</span>
            {/if}
            <div class="flex items-center gap-1">
              <Button variant="ghost" size="sm" onclick={() => service.openEdit(goal)} aria-label="Edit goal">
                <Pencil class="size-3.5" />
              </Button>
              <Button variant="ghost" size="sm" onclick={() => service.deleteGoal(goal.id, false)} aria-label="Delete goal">
                <Trash2 class="size-3.5 text-destructive" />
              </Button>
            </div>
          </div>
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}

<GoalFormSheet />
