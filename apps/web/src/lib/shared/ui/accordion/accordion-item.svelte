<script lang="ts">
  import { Accordion as AccordionPrimitive } from 'bits-ui';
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

<AccordionPrimitive.Item {value} class={cn('border-b border-border/60 pb-2 last:border-b-0', className)}>
  {#if children}
    {@render children()}
  {/if}
</AccordionPrimitive.Item>
