<script lang="ts">
  import { Popover as PopoverPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';

  let {
    class: className = '',
    children,
    child,
    ...rest
  }: {
    class?: string;
    children?: Snippet;
    child?: Snippet<[{ props: Record<string, unknown> }]>;
    id?: string;
    disabled?: boolean;
    'aria-label'?: string;
  } = $props();
</script>

{#if child}
  <PopoverPrimitive.Trigger class={className} {child} {...rest} />
{:else}
  <PopoverPrimitive.Trigger class={className} {...rest}>
    {#if children}
      {@render children()}
    {/if}
  </PopoverPrimitive.Trigger>
{/if}
