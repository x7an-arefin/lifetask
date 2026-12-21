<script lang="ts">
  import { Popover as PopoverPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';

  let {
    open = $bindable(false),
    onOpenChange,
    children
  }: {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    children?: Snippet;
  } = $props();
</script>

<PopoverPrimitive.Root bind:open {onOpenChange}>
  {#if children}
    {@render children()}
  {/if}
</PopoverPrimitive.Root>
