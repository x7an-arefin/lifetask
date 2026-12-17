<script lang="ts">
  import type { Component, Snippet } from 'svelte';

  let {
    icon: IconComponent,
    title,
    description,
    action
  }: {
    icon: Component<{ class?: string }>;
    title: string;
    description: string;
    action?: Snippet;
  } = $props();
</script>

<div class="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
  <div class="mb-4 flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
    <IconComponent class="size-5" />
  </div>
  <h3 class="text-base font-semibold text-foreground">{title}</h3>
  <p class="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
  {#if action}
    <div class="mt-5">
      {@render action()}
    </div>
  {/if}
</div>
