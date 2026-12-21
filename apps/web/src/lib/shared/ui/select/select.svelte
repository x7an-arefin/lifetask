<script lang="ts">
  import { Select as SelectPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';

  let {
    value = $bindable(''),
    open = $bindable(false),
    disabled = false,
    required = false,
    name = '',
    items = [],
    onValueChange,
    children
  }: {
    value?: string;
    open?: boolean;
    disabled?: boolean;
    required?: boolean;
    name?: string;
    items?: Array<{ value: string; label: string; disabled?: boolean }>;
    onValueChange?: (value: string) => void;
    children?: Snippet;
  } = $props();
</script>

<SelectPrimitive.Root
  type="single"
  bind:value
  bind:open
  {disabled}
  {required}
  {name}
  {items}
  {onValueChange}
>
  {#if children}
    {@render children()}
  {/if}
</SelectPrimitive.Root>
