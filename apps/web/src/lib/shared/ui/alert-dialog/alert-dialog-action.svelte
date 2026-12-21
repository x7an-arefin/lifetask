<script lang="ts">
  import { AlertDialog as AlertDialogPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    variant = 'default',
    class: className = '',
    onclick,
    disabled = false,
    children
  }: {
    variant?: 'default' | 'destructive';
    class?: string;
    onclick?: (event: MouseEvent) => void;
    disabled?: boolean;
    children?: Snippet;
  } = $props();

  const variantClass = $derived(
    variant === 'destructive'
      ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
      : 'bg-primary text-primary-foreground hover:bg-primary/90'
  );
</script>

<AlertDialogPrimitive.Action
  {onclick}
  {disabled}
  class={cn(
    'inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
    variantClass,
    className
  )}
>
  {#if children}
    {@render children()}
  {/if}
</AlertDialogPrimitive.Action>
