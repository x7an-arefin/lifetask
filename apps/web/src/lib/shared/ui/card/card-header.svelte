<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from '@shared/utils';

  let { class: className = '', children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: Snippet } = $props();
</script>

<div class={cn('flex flex-col gap-1.5 p-5', className)} {...rest}>
  {#if children}
    {@render children()}
  {/if}
</div>
