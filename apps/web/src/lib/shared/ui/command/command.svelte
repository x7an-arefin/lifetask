<script lang="ts">
  import { Command as CommandPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(''),
    shouldFilter = true,
    label = 'Command menu',
    class: className = '',
    children
  }: {
    value?: string;
    shouldFilter?: boolean;
    label?: string;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<CommandPrimitive.Root
  bind:value
  {shouldFilter}
  {label}
  loop={true}
  class={cn('flex h-full w-full flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground', className)}
>
  {#if children}
    {@render children()}
  {/if}
</CommandPrimitive.Root>
