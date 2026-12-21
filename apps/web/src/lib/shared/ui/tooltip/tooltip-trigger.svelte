<script lang="ts">
  import { Tooltip as TooltipPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<TooltipPrimitive.Trigger class={className}>
  {#if children}
    {@render children()}
  {/if}
</TooltipPrimitive.Trigger>
