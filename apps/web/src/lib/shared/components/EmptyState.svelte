<script lang="ts">
  import { MotionDiv } from '@humanspeak/svelte-motion';
  import type { Component, Snippet } from 'svelte';
  import { SPRINGS } from '@shared/motion';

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

<MotionDiv
  initial={{ opacity: 0, y: 10 }}
  animate={{ opacity: 1, y: 0 }}
  transition={SPRINGS.gentle}
  class="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center"
>
  <MotionDiv
    initial={{ scale: 0.8, rotate: -6 }}
    animate={{ scale: 1, rotate: 0 }}
    transition={SPRINGS.pop}
    class="mb-4 flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground"
  >
    <IconComponent class="size-5" />
  </MotionDiv>
  <h3 class="text-base font-semibold text-foreground">{title}</h3>
  <p class="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
  {#if action}
    <div class="mt-5">
      {@render action()}
    </div>
  {/if}
</MotionDiv>
