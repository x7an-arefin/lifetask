<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLLabelAttributes } from 'svelte/elements';
  import { cn } from '@shared/utils';

  let {
    class: className = '',
    children,
    ...rest
  }: HTMLLabelAttributes & { children?: Snippet } = $props();
</script>

<label
  class={cn('text-xs font-semibold uppercase tracking-wider text-muted-foreground', className)}
  {...rest}
>
  {#if children}
    {@render children()}
  {/if}
</label>
