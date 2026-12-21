<script lang="ts">
  import { onMount } from 'svelte';
  import Calendar from '@lucide/svelte/icons/calendar';
  import Eye from '@lucide/svelte/icons/eye';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Target from '@lucide/svelte/icons/target';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { ProgressRing } from '@shared/charts';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { markdownToPlainText } from '@shared/editor/markdown';
  import { dotColor, getSwatchClasses } from '@shared/formatters/colors';
  import { formatShortDate } from '@shared/formatters/date';
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { Progress } from '@shared/ui/progress';
  import type { GoalItem } from '../data_access/goals.model';
  import { GoalsService, setGoalsService } from '../data_access/goals.service.svelte';
  import GoalFormSheet from './GoalFormSheet.svelte';
  import GoalQuickViewSheet from './GoalQuickViewSheet.svelte';

  const service = setGoalsService(new GoalsService());
  let quickViewOpen = $state(false);
  let quickViewGoal = $state<GoalItem | null>(null);
  let deleteTarget = $state<GoalItem | null>(null);

  const areaOptions = $derived([
    { value: '', label: 'All areas' },
    ...service.areas.map((area) => ({
      value: area.id,
      label: area.name,
      dotClass: dotColor(area.color)
    }))
  ]);

  /**
  - @author arefin
  - @description Confirms Goal deletion using the chosen child task retention mode
  */
  async function confirmGoalDelete(deleteTasks: boolean): Promise<void> {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    deleteTarget = null;
    await service.deleteGoal(id, deleteTasks);
  }

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="OUTCOMES & MILESTONES"
  title="Goals"
  description="Track multi-step projects with live completion rings and safe task lifecycle controls."
>
  {#snippet actions()}
    <div class="w-48">
      <SelectField
        bind:value={service.selectedAreaId}
        options={areaOptions}
        searchable={areaOptions.length > 6}
        aria-label="Filter goals by area"
      />
    </div>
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
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="size-2.5 rounded-full {swatch.dotClass}"></span>
                <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {areaName}
                </span>
                <Badge variant={goal.status === 'completed' ? 'success' : 'secondary'}>
                  {goal.status}
                </Badge>
              </div>
              <Card.Title class="mt-2 truncate">{goal.title}</Card.Title>
              {#if goal.description}
                <p class="mt-1 line-clamp-2 text-xs text-muted-foreground">
                  {markdownToPlainText(goal.description)}
                </p>
              {/if}
            </div>
            <ProgressRing value={goal.progressPercent} size={52} strokeWidth={5} />
          </div>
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
              <Button
                variant="ghost"
                size="sm"
                onclick={() => {
                  quickViewGoal = goal;
                  quickViewOpen = true;
                }}
                aria-label="Quick view goal"
              >
                <Eye class="size-3.5" />
              </Button>
              <Button variant="ghost" size="sm" onclick={() => service.openEdit(goal)} aria-label="Edit goal">
                <Pencil class="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onclick={() => (deleteTarget = goal)}
                aria-label="Delete goal"
              >
                <Trash2 class="size-3.5 text-destructive" />
              </Button>
            </div>
          </div>
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}

<AlertDialog.Root open={deleteTarget !== null} onOpenChange={(open) => { if (!open) deleteTarget = null; }}>
  <AlertDialog.Content>
    <AlertDialog.Title>Delete Goal "{deleteTarget?.title}"?</AlertDialog.Title>
    <AlertDialog.Description>
      Choose whether linked tasks should be detached into their Area or permanently deleted alongside this Goal.
    </AlertDialog.Description>
    <div class="mt-5 flex flex-wrap justify-end gap-2">
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <Button variant="outline" onclick={() => confirmGoalDelete(false)}>
        Keep Tasks Only
      </Button>
      <AlertDialog.Action onclick={() => confirmGoalDelete(true)}>
        Delete Goal & Tasks
      </AlertDialog.Action>
    </div>
  </AlertDialog.Content>
</AlertDialog.Root>

<GoalQuickViewSheet
  bind:open={quickViewOpen}
  goal={quickViewGoal}
  areas={service.areas}
  onEdit={(goal) => service.openEdit(goal)}
  onProgressChanged={() => service.load()}
/>

<GoalFormSheet />
