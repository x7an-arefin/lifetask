<script lang="ts">
  import { Tabs as TabsPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<TabsPrimitive.List
  class={cn('inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/40 p-1', className)}
>
  {#if children}
    {@render children()}
  {/if}
</TabsPrimitive.List>
