<script lang="ts">
  import { AlertDialog as AlertDialogPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<AlertDialogPrimitive.Title class={cn('text-lg font-semibold text-foreground', className)}>
  {#if children}
    {@render children()}
  {/if}
</AlertDialogPrimitive.Title>
