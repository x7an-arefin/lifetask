<script lang="ts">
  import { Dialog as DialogPrimitive } from 'bits-ui';
  import X from '@lucide/svelte/icons/x';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let {
    class: className = '',
    showClose = true,
    children
  }: {
    class?: string;
    showClose?: boolean;
    children?: Snippet;
  } = $props();
</script>

<DialogPrimitive.Portal>
  <DialogPrimitive.Overlay class="fixed inset-0 z-[80] bg-black/65 backdrop-blur-xs transition-opacity" />
  <DialogPrimitive.Content
    class={cn(
      'fixed left-1/2 top-1/2 z-[80] flex max-h-[90vh] w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl outline-none',
      className
    )}
  >
    {#if showClose}
      <DialogPrimitive.Close
        class="absolute right-3.5 top-3.5 inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Close dialog"
      >
        <X class="size-4" />
      </DialogPrimitive.Close>
    {/if}
    {#if children}
      {@render children()}
    {/if}
  </DialogPrimitive.Content>
</DialogPrimitive.Portal>
