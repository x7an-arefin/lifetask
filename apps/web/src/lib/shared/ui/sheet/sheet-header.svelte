<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<div class={cn('flex shrink-0 flex-col gap-1 border-b border-border bg-card px-6 py-5 pr-14', className)}>
  {#if children}
    {@render children()}
  {/if}
</div>
