<script lang="ts">
  import { Skeleton } from '@shared/ui/skeleton';

  let {
    variant = 'list',
    count = 6
  }: {
    variant?: 'list' | 'cards' | 'kpi';
    count?: number;
  } = $props();
</script>

{#if variant === 'kpi'}
  <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
    {#each Array(4) as _}
      <div class="rounded-xl border border-border bg-card p-5">
        <div class="flex items-center justify-between">
          <Skeleton class="h-3 w-24" />
          <Skeleton class="size-6 rounded-md" />
        </div>
        <Skeleton class="mt-4 h-7 w-16" />
        <Skeleton class="mt-3 h-10 w-full rounded-lg" />
      </div>
    {/each}
  </div>
{:else if variant === 'cards'}
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {#each Array(count) as _}
      <div class="rounded-xl border border-border bg-card p-5">
        <div class="flex items-center gap-3">
          <Skeleton class="size-10 rounded-full" />
          <div class="flex-1 space-y-2">
            <Skeleton class="h-4 w-32" />
            <Skeleton class="h-3 w-20" />
          </div>
        </div>
        <Skeleton class="mt-4 h-3 w-full" />
        <Skeleton class="mt-2 h-3 w-2/3" />
      </div>
    {/each}
  </div>
{:else}
  <div class="flex flex-col gap-2.5">
    {#each Array(count) as _}
      <div class="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3.5">
        <div class="flex items-center gap-3">
          <Skeleton class="size-5 rounded-md" />
          <Skeleton class="h-4 w-56 sm:w-80" />
        </div>
        <div class="flex items-center gap-2">
          <Skeleton class="h-5 w-16 rounded-full" />
          <Skeleton class="size-8 rounded-md" />
        </div>
      </div>
    {/each}
  </div>
{/if}
