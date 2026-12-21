<script lang="ts">
  import { Tooltip as TooltipPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    sideOffset = 6,
    class: className = '',
    children
  }: {
    sideOffset?: number;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<TooltipPrimitive.Portal>
  <TooltipPrimitive.Content
    {sideOffset}
    class={cn(
      'z-[80] max-w-xs rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground shadow-lg',
      className
    )}
  >
    {#if children}
      {@render children()}
    {/if}
  </TooltipPrimitive.Content>
</TooltipPrimitive.Portal>
