<script lang="ts">
  import { AlertDialog as AlertDialogPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    class: className = '',
    onclick,
    disabled = false,
    children
  }: {
    class?: string;
    onclick?: (event: MouseEvent) => void;
    disabled?: boolean;
    children?: Snippet;
  } = $props();
</script>

<AlertDialogPrimitive.Cancel
  {onclick}
  {disabled}
  class={cn(
    'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-transparent px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
    className
  )}
>
  {#if children}
    {@render children()}
  {/if}
</AlertDialogPrimitive.Cancel>
