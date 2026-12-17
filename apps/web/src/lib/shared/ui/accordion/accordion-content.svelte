<script lang="ts">
  import { Accordion as AccordionPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    class: className = '',
    children
  }: {
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<AccordionPrimitive.Content class={cn('overflow-hidden pt-1 pb-2', className)}>
  {#if children}
    {@render children()}
  {/if}
</AccordionPrimitive.Content>
