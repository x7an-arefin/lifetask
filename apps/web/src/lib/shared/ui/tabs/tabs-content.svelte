<script lang="ts">
  import { Tabs as TabsPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    value,
    class: className = '',
    children
  }: {
    value: string;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<TabsPrimitive.Content {value} class={cn('outline-none', className)}>
  {#if children}
    {@render children()}
  {/if}
</TabsPrimitive.Content>
