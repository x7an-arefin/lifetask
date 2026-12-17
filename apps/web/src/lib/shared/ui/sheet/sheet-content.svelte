<script lang="ts">
  import { Dialog as SheetPrimitive } from 'bits-ui';
  import X from '@lucide/svelte/icons/x';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    class: className = '',
    children
  }: {
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<SheetPrimitive.Portal>
  <SheetPrimitive.Overlay
    class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity"
  />
  <SheetPrimitive.Content
    class={cn(
      'fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-border bg-card text-card-foreground shadow-2xl sm:max-w-xl lg:max-w-2xl',
      className
    )}
  >
    <SheetPrimitive.Close
      class="absolute right-4 top-4 inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Close panel"
    >
      <X class="size-4" />
    </SheetPrimitive.Close>
    {#if children}
      {@render children()}
    {/if}
  </SheetPrimitive.Content>
</SheetPrimitive.Portal>
