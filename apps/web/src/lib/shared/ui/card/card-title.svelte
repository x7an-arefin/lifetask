<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from '@shared/utils';

  let { class: className = '', children, ...rest }: HTMLAttributes<HTMLHeadingElement> & { children?: Snippet } = $props();
</script>

<h3 class={cn('text-base font-semibold leading-none tracking-tight', className)} {...rest}>
  {#if children}
    {@render children()}
  {/if}
</h3>
