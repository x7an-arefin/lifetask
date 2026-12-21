<script lang="ts">
  import { AlertDialog as AlertDialogPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<AlertDialogPrimitive.Description class={cn('text-sm leading-relaxed text-muted-foreground', className)}>
  {#if children}
    {@render children()}
  {/if}
</AlertDialogPrimitive.Description>
