<script lang="ts">
  import { cn } from '@shared/utils';

  export interface HeatmapCell {
    date: string;
    value: number;
    label?: string;
  }

  let {
    cells = [],
    maxValue = 5,
    onSelect
  }: {
    cells?: HeatmapCell[];
    maxValue?: number;
    onSelect?: (cell: HeatmapCell) => void;
  } = $props();

  let selectedDate = $state<string | null>(null);

  const selectedCell = $derived(cells.find((item) => item.date === selectedDate) ?? null);

  /**
  - @author arefin
  - @description Maps numeric cell activity intensity to semantic opacity utility classes
  */
  function getIntensityClass(value: number): string {
    if (value <= 0) return 'bg-muted/70 hover:bg-muted';
    const ratio = value / Math.max(maxValue, 1);
    if (ratio <= 0.25) return 'bg-primary/25 hover:bg-primary/35';
    if (ratio <= 0.5) return 'bg-primary/45 hover:bg-primary/55';
    if (ratio <= 0.75) return 'bg-primary/70 hover:bg-primary/80';
    return 'bg-primary hover:bg-primary/90';
  }

  /**
  - @author arefin
  - @description Records selected heatmap date and forwards optional click callback
  */
  function handleSelect(cell: HeatmapCell): void {
    selectedDate = cell.date;
    onSelect?.(cell);
  }
</script>

<div class="space-y-2.5">
  <div class="overflow-x-auto pb-1">
    <div class="grid auto-cols-[minmax(14px,1fr)] grid-flow-col grid-rows-7 gap-1 min-w-[260px]">
      {#each cells as cell (cell.date)}
        <button
          type="button"
          title={cell.label ?? `${cell.date}: ${cell.value}`}
          aria-label={cell.label ?? `${cell.date}: ${cell.value}`}
          class={cn(
            'h-3.5 w-3.5 rounded-[4px] border border-transparent transition-all',
            getIntensityClass(cell.value),
            selectedDate === cell.date && 'ring-2 ring-ring ring-offset-1 ring-offset-background'
          )}
          onclick={() => handleSelect(cell)}
        ></button>
      {/each}
    </div>
  </div>

  <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
    <div>
      {#if selectedCell}
        <span class="font-medium text-foreground">{selectedCell.date}:</span>
        <span>{selectedCell.label ?? selectedCell.value}</span>
      {:else}
        <span>Click any day cell to inspect details</span>
      {/if}
    </div>
    <div class="flex items-center gap-1">
      <span>Less</span>
      <span class="size-2.5 rounded-[3px] bg-muted/70"></span>
      <span class="size-2.5 rounded-[3px] bg-primary/25"></span>
      <span class="size-2.5 rounded-[3px] bg-primary/50"></span>
      <span class="size-2.5 rounded-[3px] bg-primary/75"></span>
      <span class="size-2.5 rounded-[3px] bg-primary"></span>
      <span>More</span>
    </div>
  </div>
</div>
