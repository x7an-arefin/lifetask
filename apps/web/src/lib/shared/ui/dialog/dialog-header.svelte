<script lang="ts">
  import { Dialog as DialogPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<div class={cn('flex flex-col gap-1 border-b border-border px-6 py-5 pr-12', className)}>
  {#if children}
    {@render children()}
  {/if}
</div>
