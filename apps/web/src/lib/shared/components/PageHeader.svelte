<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    eyebrow = '',
    title,
    description = '',
    serif = false,
    actions
  }: {
    eyebrow?: string;
    title: string;
    description?: string;
    serif?: boolean;
    actions?: Snippet;
  } = $props();
</script>

<div class="mb-6 flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
  <div class="min-w-0">
    {#if eyebrow}
      <p class="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        {eyebrow}
      </p>
    {/if}
    <h1 class={serif ? 'font-reflection text-3xl font-normal tracking-tight text-foreground sm:text-4xl' : 'text-2xl font-semibold tracking-tight text-foreground sm:text-3xl'}>
      {title}
    </h1>
    {#if description}
      <p class="mt-1.5 text-sm text-muted-foreground">{description}</p>
    {/if}
  </div>
  {#if actions}
    <div class="flex shrink-0 flex-wrap items-center gap-2">
      {@render actions()}
    </div>
  {/if}
</div>
