<script lang="ts">
  import type { Snippet } from 'svelte';
  import * as Sheet from '@shared/ui/sheet';

  let {
    open = $bindable(false),
    title,
    description = '',
    class: className = '',
    headerBadge,
    children,
    footer
  }: {
    open?: boolean;
    title: string;
    description?: string;
    class?: string;
    headerBadge?: Snippet;
    children?: Snippet;
    footer?: Snippet;
  } = $props();
</script>

<Sheet.Root bind:open>
  <Sheet.Content class={className}>
    <Sheet.Header>
      <div class="flex flex-wrap items-center gap-2">
        <Sheet.Title>{title}</Sheet.Title>
        {#if headerBadge}
          {@render headerBadge()}
        {/if}
      </div>
      {#if description}
        <Sheet.Description>{description}</Sheet.Description>
      {/if}
    </Sheet.Header>

    <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
      <div class="flex flex-col gap-5">
        {#if children}
          {@render children()}
        {/if}
      </div>
    </div>

    {#if footer}
      <Sheet.Footer>
        {@render footer()}
      </Sheet.Footer>
    {/if}
  </Sheet.Content>
</Sheet.Root>
