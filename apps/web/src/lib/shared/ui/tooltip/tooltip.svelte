<script lang="ts">
  import { Tooltip as TooltipPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';

  let {
    open = $bindable(false),
    delayDuration = 250,
    children
  }: {
    open?: boolean;
    delayDuration?: number;
    children?: Snippet;
  } = $props();
</script>

<TooltipPrimitive.Root bind:open {delayDuration}>
  {#if children}
    {@render children()}
  {/if}
</TooltipPrimitive.Root>
