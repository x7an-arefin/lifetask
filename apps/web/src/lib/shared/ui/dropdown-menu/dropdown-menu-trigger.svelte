<script lang="ts">
  import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui';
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
    'aria-label'?: string;
    title?: string;
  } = $props();
</script>

{#if child}
  <DropdownMenuPrimitive.Trigger class={className} {child} {...rest} />
{:else}
  <DropdownMenuPrimitive.Trigger class={className} {...rest}>
    {#if children}
      {@render children()}
    {/if}
  </DropdownMenuPrimitive.Trigger>
{/if}
