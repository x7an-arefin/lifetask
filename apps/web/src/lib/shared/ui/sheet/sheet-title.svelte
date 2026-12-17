<script lang="ts">
  import { Dialog as SheetPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<SheetPrimitive.Title class={cn('text-lg font-semibold tracking-tight text-foreground', className)}>
  {#if children}
    {@render children()}
  {/if}
</SheetPrimitive.Title>
