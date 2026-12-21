<script lang="ts">
  import { Command as CommandPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    heading = '',
    value,
    class: className = '',
    children
  }: {
    heading?: string;
    value?: string;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<CommandPrimitive.Group {value} class={cn('py-1', className)}>
  {#if heading}
    <CommandPrimitive.GroupHeading class="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {heading}
    </CommandPrimitive.GroupHeading>
  {/if}
  <CommandPrimitive.GroupItems>
    {#if children}
      {@render children()}
    {/if}
  </CommandPrimitive.GroupItems>
</CommandPrimitive.Group>
