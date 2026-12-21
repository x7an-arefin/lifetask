<script lang="ts">
  import { AlertDialog as AlertDialogPrimitive } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { cn } from '@shared/utils';

  let { class: className = '', children }: { class?: string; children?: Snippet } = $props();
</script>

<AlertDialogPrimitive.Portal>
  <AlertDialogPrimitive.Overlay class="fixed inset-0 z-[90] bg-black/65 backdrop-blur-xs" />
  <AlertDialogPrimitive.Content
    class={cn(
      'fixed left-1/2 top-1/2 z-[90] flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-2xl outline-none',
      className
    )}
  >
    {#if children}
      {@render children()}
    {/if}
  </AlertDialogPrimitive.Content>
</AlertDialogPrimitive.Portal>
