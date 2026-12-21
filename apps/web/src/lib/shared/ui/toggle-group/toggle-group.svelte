<script lang="ts">
  import { ToggleGroup as ToggleGroupPrimitive } from 'bits-ui';
  import { LayoutGroup } from '@humanspeak/svelte-motion';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    type: _groupType = 'single',
    value = $bindable(''),
    disabled = false,
    onValueChange,
    class: className = '',
    children,
    'aria-label': ariaLabel
  }: {
    type?: 'single';
    value?: string;
    disabled?: boolean;
    onValueChange?: (value: string) => void;
    class?: string;
    children?: Snippet;
    'aria-label'?: string;
  } = $props();

  const groupId = $props.id();
</script>

<LayoutGroup id={`toggle-${groupId}`}>
  <ToggleGroupPrimitive.Root
    type="single"
    bind:value
    {disabled}
    {onValueChange}
    aria-label={ariaLabel}
    class={cn('inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/40 p-1', className)}
  >
    {#if children}
      {@render children()}
    {/if}
  </ToggleGroupPrimitive.Root>
</LayoutGroup>
