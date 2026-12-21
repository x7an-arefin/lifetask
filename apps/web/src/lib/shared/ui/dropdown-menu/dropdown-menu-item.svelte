<script lang="ts">
  import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    destructive = false,
    disabled = false,
    onSelect,
    class: className = '',
    children
  }: {
    destructive?: boolean;
    disabled?: boolean;
    onSelect?: () => void;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<DropdownMenuPrimitive.Item
  {disabled}
  {onSelect}
  class={cn(
    'flex min-h-9 cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-none transition-colors data-[highlighted]:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
    destructive ? 'text-destructive data-[highlighted]:bg-destructive/15' : 'text-popover-foreground',
    className
  )}
>
  {#if children}
    {@render children()}
  {/if}
</DropdownMenuPrimitive.Item>
