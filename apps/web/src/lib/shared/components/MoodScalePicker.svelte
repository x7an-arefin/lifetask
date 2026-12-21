<script lang="ts">
  import { LayoutGroup, MotionButton, MotionDiv } from '@humanspeak/svelte-motion';
  import { SPRINGS } from '@shared/motion';
  import { cn } from '@shared/utils';
  import { SCALE_REACTIONS, type ScaleKind } from './mood-reactions';

  let {
    value = $bindable(3),
    kind = 'mood',
    id,
    class: className = ''
  }: {
    value?: number;
    kind?: ScaleKind;
    id?: string;
    class?: string;
  } = $props();

  const instanceId = $props.id();
  const options = $derived(SCALE_REACTIONS[kind]);
</script>

<LayoutGroup id={`scale-${kind}-${instanceId}`}>
  <div {id} role="radiogroup" class={cn('grid grid-cols-5 gap-2', className)}>
    {#each options as option (option.score)}
      {@const active = value === option.score}
      {@const ReactionIcon = option.icon}
      <MotionButton
        type="button"
        role="radio"
        aria-checked={active}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.94 }}
        transition={SPRINGS.snappy}
        onclick={() => (value = option.score)}
        class={cn(
          'relative flex min-h-16 min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border px-1 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-1.5',
          active
            ? 'border-transparent text-foreground shadow-xs'
            : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground'
        )}
      >
        {#if active}
          <MotionDiv
            layoutId="scale-active-pill"
            transition={SPRINGS.snappy}
            class={cn('absolute inset-0 rounded-xl border', option.tone)}
          />
        {/if}

        <span class="relative z-10 flex w-full min-w-0 flex-col items-center justify-center gap-1">
          <span class={active ? option.iconColorClass : 'text-muted-foreground'}>
            <ReactionIcon size={22} solid={active} play={active} />
          </span>
          <span class="flex w-full min-w-0 flex-col items-center justify-center gap-0.5 leading-tight sm:flex-row sm:gap-1 sm:leading-none">
            <span class="text-xs font-bold tabular-nums">{option.score}</span>
            <span class="hidden text-[10px] font-medium sm:inline">·</span>
            <span class="max-w-full truncate text-[9px] font-medium sm:text-[10px]">{option.label}</span>
          </span>
        </span>
      </MotionButton>
    {/each}
  </div>
</LayoutGroup>
