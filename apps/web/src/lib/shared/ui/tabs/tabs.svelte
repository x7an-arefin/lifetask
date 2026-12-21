<script lang="ts">
  import { Tabs as TabsPrimitive } from 'bits-ui';
  import { LayoutGroup } from '@humanspeak/svelte-motion';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(''),
    onValueChange,
    class: className = '',
    children
  }: {
    value?: string;
    onValueChange?: (value: string) => void;
    class?: string;
    children?: Snippet;
  } = $props();

  const groupId = $props.id();
</script>

<LayoutGroup id={`tabs-${groupId}`}>
  <TabsPrimitive.Root bind:value {onValueChange} class={cn('flex flex-col gap-4', className)}>
    {#if children}
      {@render children()}
    {/if}
  </TabsPrimitive.Root>
</LayoutGroup>
