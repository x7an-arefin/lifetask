<script lang="ts">
  import { onMount } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import Layers from '@lucide/svelte/icons/layers';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { WORKFLOW_OPTIONS } from '../data_access/areas.model';
  import { AreasService, setAreasService } from '../data_access/areas.service.svelte';
  import AreaFormSheet from './AreaFormSheet.svelte';

  const service = setAreasService(new AreasService());

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="LIFE STRUCTURE"
  title="Areas of Life"
  description="Isolate personal life, work, and learning with dedicated workflows and WIP guardrails."
>
  {#snippet actions()}
    <Button onclick={() => service.openCreate()}>
      <Plus class="size-4" />
      New Area
    </Button>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if service.activeItems.length === 0}
  <EmptyState
    icon={Layers}
    title="No areas created yet"
    description="Create your first Area of Life such as Personal Life or Work to organize goals and tasks."
  >
    {#snippet action()}
      <Button onclick={() => service.openCreate()}>
        <Plus class="size-4" />
        Create First Area
      </Button>
    {/snippet}
  </EmptyState>
{:else}
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {#each service.activeItems as area (area.id)}
      {@const swatch = getSwatchClasses(area.color)}
      {@const wf = WORKFLOW_OPTIONS.find((item) => item.value === area.workflow)}
      <Card.Root class="flex flex-col justify-between transition-colors hover:border-primary/40">
        <Card.Header>
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="size-3 rounded-full {swatch.dotClass}"></span>
              <Card.Title>{area.name}</Card.Title>
            </div>
            <Badge variant="secondary">{wf?.label ?? area.workflow}</Badge>
          </div>
          {#if area.description}
            <p class="mt-2 line-clamp-2 text-xs text-muted-foreground">{area.description}</p>
          {/if}
        </Card.Header>
        <Card.Content class="flex items-center justify-between pt-2">
          <div class="flex items-center gap-2 text-xs text-muted-foreground">
            {#if area.wipLimit !== null}
              <span>WIP Limit: {area.wipLimit}</span>
            {:else}
              <span>No WIP limit</span>
            {/if}
          </div>
          <div class="flex items-center gap-1">
            <Button variant="ghost" size="sm" onclick={() => service.openEdit(area)} aria-label="Edit area">
              <Pencil class="size-3.5" />
            </Button>
            <Button variant="ghost" size="sm" onclick={() => service.removeArea(area.id)} aria-label="Delete area">
              <Trash2 class="size-3.5 text-destructive" />
            </Button>
          </div>
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}

<AreaFormSheet />
