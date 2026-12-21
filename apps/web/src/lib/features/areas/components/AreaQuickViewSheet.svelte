<script lang="ts">
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import Layers from '@lucide/svelte/icons/layers';
  import Pencil from '@lucide/svelte/icons/pencil';
  import DetailSheet from '@shared/components/DetailSheet.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import { WORKFLOW_OPTIONS, type AreaItem } from '../data_access/areas.model';

  let {
    open = $bindable(false),
    area,
    onEdit
  }: {
    open?: boolean;
    area: AreaItem | null;
    onEdit?: (area: AreaItem) => void;
  } = $props();

  const wf = $derived(area ? WORKFLOW_OPTIONS.find((item) => item.value === area.workflow) : null);
  const swatch = $derived(getSwatchClasses(area?.color ?? 'blue'));
</script>

<DetailSheet
  bind:open
  title={area?.name ?? 'Area Overview'}
  description={wf?.description ?? 'Area of Life configuration and focus scope.'}
>
  {#snippet headerBadge()}
    {#if area}
      <Badge variant="secondary">{wf?.label ?? area.workflow}</Badge>
    {/if}
  {/snippet}

  {#if area}
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div class="rounded-xl border border-border/70 bg-background/50 p-3.5">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Accent Color</p>
        <p class="mt-1.5 flex items-center gap-2 text-xs font-medium capitalize text-foreground">
          <span class="size-3 rounded-full {swatch.dotClass}"></span>
          {area.color}
        </p>
      </div>
      <div class="rounded-xl border border-border/70 bg-background/50 p-3.5">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">WIP Guardrail</p>
        <p class="mt-1.5 text-xs font-medium text-foreground">
          {area.wipLimit !== null ? `${area.wipLimit} active tasks max` : 'Unlimited'}
        </p>
      </div>
      <div class="rounded-xl border border-border/70 bg-background/50 p-3.5">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Badge Counters</p>
        <p class="mt-1.5 text-xs font-medium text-foreground">
          {area.showBadgeCount ? 'Shown in workspace nav' : 'Hidden'}
        </p>
      </div>
    </div>

    <div class="space-y-2 rounded-xl border border-border/70 bg-background/50 p-4">
      <p class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Layers class="size-3.5 text-primary" />
        Scope & Rituals
      </p>
      {#if area.description}
        <RichTextPreview content={area.description} class="text-sm" />
      {:else}
        <p class="text-xs italic text-muted-foreground">No description provided for this Area yet.</p>
      {/if}
    </div>
  {/if}

  {#snippet footer()}
    <div class="flex w-full flex-wrap items-center justify-between gap-2">
      <Button type="button" variant="outline" href="/tasks" class="min-h-10">
        Open Tasks Board
        <ArrowRight class="size-4" />
      </Button>
      <div class="flex items-center gap-2">
        <Button type="button" variant="outline" class="min-h-10" onclick={() => (open = false)}>
          Close
        </Button>
        {#if area && onEdit}
          <Button
            type="button"
            class="min-h-10"
            onclick={() => {
              const target = area;
              open = false;
              onEdit(target);
            }}
          >
            <Pencil class="size-4" />
            Edit Area
          </Button>
        {/if}
      </div>
    </div>
  {/snippet}
</DetailSheet>
