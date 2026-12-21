<script lang="ts">
  import { Select as SelectPrimitive } from 'bits-ui';
  import Check from '@lucide/svelte/icons/check';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    value,
    label,
    disabled = false,
    class: className = '',
    children: itemContent
  }: {
    value: string;
    label?: string;
    disabled?: boolean;
    class?: string;
    children?: Snippet<[{ selected: boolean; highlighted: boolean }]>;
  } = $props();
</script>

<SelectPrimitive.Item
  {value}
  {label}
  {disabled}
  class={cn(
    'relative flex min-h-9 w-full cursor-pointer select-none items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-popover-foreground outline-none transition-colors data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[selected]:font-medium data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
    className
  )}
>
  {#snippet children({ selected, highlighted })}
    <span class="flex min-w-0 flex-1 items-center gap-2">
      {#if itemContent}
        {@render itemContent({ selected, highlighted })}
      {:else}
        <span class="truncate">{label ?? value}</span>
      {/if}
    </span>
    {#if selected}
      <Check class="size-4 shrink-0 text-primary" />
    {/if}
  {/snippet}
</SelectPrimitive.Item>
