<script lang="ts">
  import { Command as CommandPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<CommandPrimitive.List class={cn('max-h-80 overflow-y-auto overflow-x-hidden p-1.5', className)}>
  {#if children}
    {@render children()}
  {/if}
</CommandPrimitive.List>
