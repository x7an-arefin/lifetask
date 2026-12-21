<script lang="ts">
  import { onMount } from 'svelte';
  import Archive from '@lucide/svelte/icons/archive';
  import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
  import Eye from '@lucide/svelte/icons/eye';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { dotColor } from '@shared/formatters/colors';
  import { formatDaysAgo } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import { TasksService, setTasksService } from '../data_access/tasks.service.svelte';
  import TaskQuickViewSheet from './TaskQuickViewSheet.svelte';

  const service = setTasksService(new TasksService());

  const headline = $derived(
    `${service.logbookItems.length} completed ${service.logbookItems.length === 1 ? 'task' : 'tasks'}, keep it up!`
  );

  const areaOptions = $derived([
    { value: '', label: 'All areas' },
    ...service.areas.map((area) => ({
      value: area.id,
      label: area.name,
      dotClass: dotColor(area.color)
    }))
  ]);

  onMount(() => {
    service.loadLogbook();
  });
</script>

<PageHeader
  eyebrow="MOMENTUM ARCHIVE"
  title={headline}
  description="Celebrate finished work across your Areas of Life."
  serif={true}
>
  {#snippet actions()}
    <div class="w-48">
      <SelectField
        bind:value={service.selectedAreaId}
        options={areaOptions}
        searchable={areaOptions.length > 6}
        aria-label="Filter logbook by area"
        onValueChange={() => service.loadLogbook()}
      />
    </div>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="list" count={5} />
{:else if service.logbookItems.length === 0}
  <EmptyState
    icon={Archive}
    title="No completed tasks yet"
    description="Tasks you complete will appear here with completion timestamps and Area tags."
  />
{:else}
  <div class="flex flex-col gap-2">
    {#each service.logbookItems as task (task.id)}
      {@const areaName = service.areas.find((a) => a.id === task.areaId)?.name ?? 'Area'}
      <button
        type="button"
        onclick={() => service.openQuickView(task)}
        class="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/30"
      >
        <div class="flex min-w-0 items-center gap-3">
          <CheckCircle2 class="size-4 shrink-0 text-success" />
          <span class="truncate text-sm font-medium text-foreground">{task.title}</span>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <Badge variant="secondary">{areaName}</Badge>
          <Badge variant="success">{formatDaysAgo(task.completedAt)}</Badge>
          <Eye class="size-3.5 text-muted-foreground" />
        </div>
      </button>
    {/each}
  </div>
{/if}

<TaskQuickViewSheet
  bind:open={service.quickViewOpen}
  task={service.quickViewTask}
  areas={service.areas}
  subtasks={service.quickViewTask ? service.subtasksByTask[service.quickViewTask.id] ?? [] : []}
  onReopen={(taskId) => service.reopenTask(taskId)}
  onDelete={(taskId) => service.deleteTask(taskId)}
/>
