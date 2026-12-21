<script lang="ts">
  import { Dialog as DialogPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<DialogPrimitive.Description class={cn('text-sm text-muted-foreground', className)}>
  {#if children}
    {@render children()}
  {/if}
</DialogPrimitive.Description>
