<script lang="ts">
  import { onMount } from 'svelte';
  import Eye from '@lucide/svelte/icons/eye';
  import Layers from '@lucide/svelte/icons/layers';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { markdownToPlainText } from '@shared/editor/markdown';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import type { AreaItem } from '../data_access/areas.model';
  import { WORKFLOW_OPTIONS } from '../data_access/areas.model';
  import { AreasService, setAreasService } from '../data_access/areas.service.svelte';
  import AreaFormSheet from './AreaFormSheet.svelte';
  import AreaQuickViewSheet from './AreaQuickViewSheet.svelte';

  const service = setAreasService(new AreasService());
  let quickViewOpen = $state(false);
  let quickViewArea = $state<AreaItem | null>(null);
  let deletingAreaId = $state<string | null>(null);

  /**
  - @author arefin
  - @description Confirms deletion of the pending Area of Life and resets modal state
  */
  async function confirmDelete(): Promise<void> {
    if (!deletingAreaId) return;
    const id = deletingAreaId;
    deletingAreaId = null;
    await service.removeArea(id);
  }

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
            <p class="mt-2 line-clamp-2 text-xs text-muted-foreground">
              {markdownToPlainText(area.description)}
            </p>
          {/if}
        </Card.Header>
        <Card.Content class="flex items-center justify-between pt-2">
          <div class="flex items-center gap-2 text-xs text-muted-foreground">
            {#if area.wipLimit !== null}
              <Badge variant="outline">WIP Limit: {area.wipLimit}</Badge>
            {:else}
              <span>No WIP limit</span>
            {/if}
          </div>
          <div class="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onclick={() => {
                quickViewArea = area;
                quickViewOpen = true;
              }}
              aria-label="Quick view area"
            >
              <Eye class="size-3.5" />
            </Button>
            <Button variant="ghost" size="sm" onclick={() => service.openEdit(area)} aria-label="Edit area">
              <Pencil class="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onclick={() => (deletingAreaId = area.id)}
              aria-label="Delete area"
            >
              <Trash2 class="size-3.5 text-destructive" />
            </Button>
          </div>
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}

<AlertDialog.Root open={deletingAreaId !== null} onOpenChange={(open) => { if (!open) deletingAreaId = null; }}>
  <AlertDialog.Content>
    <AlertDialog.Title>Delete Area of Life?</AlertDialog.Title>
    <AlertDialog.Description>
      This removes the Area and unlinks or deletes associated items depending on your server rules.
    </AlertDialog.Description>
    <div class="mt-5 flex justify-end gap-2">
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirmDelete}>Delete Area</AlertDialog.Action>
    </div>
  </AlertDialog.Content>
</AlertDialog.Root>

<AreaQuickViewSheet
  bind:open={quickViewOpen}
  area={quickViewArea}
  onEdit={(area) => service.openEdit(area)}
/>

<AreaFormSheet />
