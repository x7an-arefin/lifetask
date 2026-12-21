<script lang="ts">
  import { Accordion as AccordionPrimitive } from 'bits-ui';
  import { MotionDiv } from '@humanspeak/svelte-motion';
  import type { Snippet } from 'svelte';
  import { SPRINGS } from '@shared/motion';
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
  <MotionDiv
    initial={{ opacity: 0, y: -4 }}
    animate={{ opacity: 1, y: 0 }}
    transition={SPRINGS.gentle}
  >
    {#if children}
      {@render children()}
    {/if}
  </MotionDiv>
</AccordionPrimitive.Content>
