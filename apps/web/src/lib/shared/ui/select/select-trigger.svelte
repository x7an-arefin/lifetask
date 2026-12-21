<script lang="ts">
  import { Select as SelectPrimitive } from 'bits-ui';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    id,
    size = 'default',
    class: className = '',
    children,
    ...rest
  }: {
    id?: string;
    size?: 'sm' | 'default';
    class?: string;
    children?: Snippet;
    'aria-label'?: string;
    disabled?: boolean;
  } = $props();

  const sizeClasses = {
    sm: 'h-9 min-h-[36px] px-2.5 text-xs',
    default: 'h-10 min-h-[40px] px-3 text-sm'
  };
</script>

<SelectPrimitive.Trigger
  {id}
  class={cn(
    'flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-background text-left font-medium text-foreground shadow-xs transition-colors hover:border-ring/50 hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
    sizeClasses[size],
    className
  )}
  {...rest}
>
  <span class="flex min-w-0 flex-1 items-center gap-2 truncate">
    {#if children}
      {@render children()}
    {/if}
  </span>
  <ChevronDown class="size-4 shrink-0 text-muted-foreground transition-transform duration-150" />
</SelectPrimitive.Trigger>
