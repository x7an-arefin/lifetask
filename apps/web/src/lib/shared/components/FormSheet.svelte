<script lang="ts">
  import type { Snippet } from 'svelte';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import * as Sheet from '@shared/ui/sheet';
  import { Button } from '@shared/ui/button';

  let {
    open = $bindable(false),
    title,
    description = '',
    submitLabel = 'Save',
    submitting = false,
    onSubmit,
    children
  }: {
    open?: boolean;
    title: string;
    description?: string;
    submitLabel?: string;
    submitting?: boolean;
    onSubmit?: (event: SubmitEvent) => void | Promise<void>;
    children?: Snippet;
  } = $props();
</script>

<Sheet.Root bind:open>
  <Sheet.Content>
    <Sheet.Header>
      <Sheet.Title>{title}</Sheet.Title>
      {#if description}
        <Sheet.Description>{description}</Sheet.Description>
      {/if}
    </Sheet.Header>
    <form
      onsubmit={onSubmit}
      class="flex min-h-0 flex-1 flex-col"
    >
      <div class="flex-1 overflow-y-auto px-6 py-5">
        <div class="flex flex-col gap-5">
          {#if children}
            {@render children()}
          {/if}
        </div>
      </div>
      <Sheet.Footer class="justify-between gap-2 sm:justify-end">
        <Button
          type="button"
          variant="outline"
          class="min-h-10 flex-1 sm:flex-none"
          onclick={() => (open = false)}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" class="min-h-10 flex-1 sm:flex-none" disabled={submitting}>
          {#if submitting}
            <LoaderCircle class="size-4 animate-spin" />
          {/if}
          {submitLabel}
        </Button>
      </Sheet.Footer>
    </form>
  </Sheet.Content>
</Sheet.Root>
