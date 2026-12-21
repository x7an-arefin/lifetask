<script lang="ts">
  import { Popover as PopoverPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    class: className = '',
    sideOffset = 6,
    align = 'start',
    children
  }: {
    class?: string;
    sideOffset?: number;
    align?: 'start' | 'center' | 'end';
    children?: Snippet;
  } = $props();
</script>

<PopoverPrimitive.Portal>
  <PopoverPrimitive.Content
    {sideOffset}
    {align}
    class={cn(
      'z-[70] w-auto max-w-[94vw] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-xl outline-none',
      className
    )}
  >
    {#if children}
      {@render children()}
    {/if}
  </PopoverPrimitive.Content>
</PopoverPrimitive.Portal>
