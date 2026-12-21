<script lang="ts">
  import { cn } from '@shared/utils';

  export interface SparklineBarItem {
    label: string;
    count: number;
    hint?: string;
    colorClass?: string;
  }

  let {
    items = [],
    emptyText = 'No breakdown data yet.',
    class: className = ''
  }: {
    items?: SparklineBarItem[];
    emptyText?: string;
    class?: string;
  } = $props();

  const maxCount = $derived(Math.max(1, ...items.map((item) => item.count)));
</script>

{#if items.length === 0}
  <p class={cn('text-xs text-muted-foreground', className)}>{emptyText}</p>
{:else}
  <div class={cn('space-y-2.5', className)}>
    {#each items as item}
      {@const widthPct = Math.max(4, Math.round((item.count / maxCount) * 100))}
      <div class="space-y-1">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="truncate font-medium text-foreground">{item.label}</span>
          <span class="shrink-0 text-muted-foreground">{item.hint ?? item.count}</span>
        </div>
        <div class="h-2 w-full overflow-hidden rounded-full bg-muted/70">
          <div
            class={cn('h-full rounded-full transition-all duration-300', item.colorClass ?? 'bg-primary')}
            style={`width:${widthPct}%`}
          ></div>
        </div>
      </div>
    {/each}
  </div>
{/if}
