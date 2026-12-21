<script lang="ts">
  import { Command as CommandPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<CommandPrimitive.Empty class={cn('py-8 text-center text-sm text-muted-foreground', className)}>
  {#if children}
    {@render children()}
  {/if}
</CommandPrimitive.Empty>
