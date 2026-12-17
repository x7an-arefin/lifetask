<script lang="ts">
  import { Dialog as SheetPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';

  let { open = $bindable(false), children }: { open?: boolean; children?: Snippet } = $props();
</script>

<SheetPrimitive.Root bind:open>
  {#if children}
    {@render children()}
  {/if}
</SheetPrimitive.Root>
