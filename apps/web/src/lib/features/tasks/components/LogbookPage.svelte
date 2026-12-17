<script lang="ts">
  import { onMount } from 'svelte';
  import Archive from '@lucide/svelte/icons/archive';
  import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { formatDaysAgo } from '@shared/formatters/date';
  import { TasksService, setTasksService } from '../data_access/tasks.service.svelte';

  const service = setTasksService(new TasksService());

  const headline = $derived(
    `${service.logbookItems.length} completed ${service.logbookItems.length === 1 ? 'task' : 'tasks'}, keep it up!`
  );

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
    <select
      bind:value={service.selectedAreaId}
      onchange={() => service.loadLogbook()}
      class="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Filter logbook by area"
    >
      <option value="">All areas</option>
      {#each service.areas as area (area.id)}
        <option value={area.id}>{area.name}</option>
      {/each}
    </select>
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
      <div class="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3">
        <div class="flex min-w-0 items-center gap-3">
          <CheckCircle2 class="size-4 shrink-0 text-success" />
          <span class="truncate text-sm font-medium text-foreground">{task.title}</span>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <Badge variant="secondary">{areaName}</Badge>
          <Badge variant="success">{formatDaysAgo(task.completedAt)}</Badge>
        </div>
      </div>
    {/each}
  </div>
{/if}
