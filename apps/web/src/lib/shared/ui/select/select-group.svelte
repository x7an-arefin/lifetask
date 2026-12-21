<script lang="ts">
  import { Select as SelectPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<SelectPrimitive.Group class={cn('py-1', className)}>
  {#if children}
    {@render children()}
  {/if}
</SelectPrimitive.Group>
