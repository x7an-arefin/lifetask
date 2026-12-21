<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<div class={cn('mt-auto flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-card px-6 py-4', className)}>
  {#if children}
    {@render children()}
  {/if}
</div>
