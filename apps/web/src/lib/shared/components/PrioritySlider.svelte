<script lang="ts">
  import { Slider } from '@shared/ui/slider';
  import { Badge } from '@shared/ui/badge';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(0),
    id,
    class: className = ''
  }: {
    value?: number;
    id?: string;
    class?: string;
  } = $props();

  const tiers = [
    { label: 'Low', value: -25 },
    { label: 'Normal', value: 0 },
    { label: 'High', value: 40 },
    { label: 'Urgent', value: 75 }
  ];

  const semanticLabel = $derived(
    value >= 60 ? 'Urgent' : value >= 25 ? 'High' : value <= -15 ? 'Low' : 'Normal'
  );
  const badgeVariant = $derived<'destructive' | 'default' | 'secondary' | 'outline'>(
    value >= 60 ? 'destructive' : value >= 25 ? 'default' : value <= -15 ? 'outline' : 'secondary'
  );
</script>

<div {id} class={cn('flex flex-col gap-2.5 rounded-xl border border-border bg-background/60 p-3', className)}>
  <div class="flex items-center justify-between gap-2">
    <div class="flex flex-wrap gap-1.5">
      {#each tiers as tier (tier.label)}
        {@const active = Math.abs(value - tier.value) <= 10}
        <button
          type="button"
          onclick={() => (value = tier.value)}
          class={cn(
            'rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
            active
              ? 'border-primary bg-primary/15 text-primary'
              : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
        >
          {tier.label}
        </button>
      {/each}
    </div>
    <Badge variant={badgeVariant} class="tabular-nums">{semanticLabel} ({value > 0 ? `+${value}` : value})</Badge>
  </div>
  <Slider bind:value min={-100} max={100} step={5} aria-label="Task priority" />
</div>
