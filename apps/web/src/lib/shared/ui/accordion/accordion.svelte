<script lang="ts">
  import { Accordion as AccordionPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    type = 'multiple',
    value = $bindable([]),
    onValueChange,
    class: className = '',
    children
  }: {
    type?: 'multiple';
    value?: string[];
    onValueChange?: (next: string[]) => void;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<AccordionPrimitive.Root {type} bind:value {onValueChange} class={cn('flex flex-col gap-1', className)}>
  {#if children}
    {@render children()}
  {/if}
</AccordionPrimitive.Root>
