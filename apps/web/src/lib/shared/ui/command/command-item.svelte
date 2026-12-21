<script lang="ts">
  import { Command as CommandPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    value,
    keywords = [],
    disabled = false,
    onSelect,
    class: className = '',
    children
  }: {
    value?: string;
    keywords?: string[];
    disabled?: boolean;
    onSelect?: () => void;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<CommandPrimitive.Item
  {value}
  {keywords}
  {disabled}
  {onSelect}
  class={cn(
    'relative flex min-h-10 w-full cursor-pointer select-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-popover-foreground outline-none transition-colors data-[selected]:bg-accent data-[selected]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
    className
  )}
>
  {#if children}
    {@render children()}
  {/if}
</CommandPrimitive.Item>
