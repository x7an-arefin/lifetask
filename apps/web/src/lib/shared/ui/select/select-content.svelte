<script lang="ts">
  import { Select as SelectPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    class: className = '',
    sideOffset = 6,
    children
  }: {
    class?: string;
    sideOffset?: number;
    children?: Snippet;
  } = $props();
</script>

<SelectPrimitive.Portal>
  <SelectPrimitive.Content
    {sideOffset}
    class={cn(
      'z-[70] min-w-[var(--bits-select-anchor-width)] max-w-[92vw] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl',
      className
    )}
  >
    <SelectPrimitive.Viewport class="max-h-72 overflow-y-auto p-1.5">
      {#if children}
        {@render children()}
      {/if}
    </SelectPrimitive.Viewport>
  </SelectPrimitive.Content>
</SelectPrimitive.Portal>
