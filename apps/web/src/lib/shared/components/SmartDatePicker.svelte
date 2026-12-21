<script lang="ts">
  import { parseDate, today, getLocalTimeZone, type DateValue } from '@internationalized/date';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import X from '@lucide/svelte/icons/x';
  import * as Popover from '@shared/ui/popover';
  import { Calendar } from '@shared/ui/calendar';
  import { Button } from '@shared/ui/button';
  import { formatShortDate } from '@shared/formatters/date';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(''),
    placeholder = 'Pick a date',
    id,
    required = false,
    allowClear = true,
    class: className = '',
    'aria-label': ariaLabel,
    onChange
  }: {
    value?: string;
    placeholder?: string;
    id?: string;
    required?: boolean;
    allowClear?: boolean;
    class?: string;
    'aria-label'?: string;
    onChange?: (isoDate: string) => void;
  } = $props();

  let open = $state(false);
  const parsedValue = $derived.by(() => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    try {
      return parseDate(value);
    } catch {
      return undefined;
    }
  });

  /**
  - @author arefin
  - @description Applies an ISO date selection and closes the calendar popover
  */
  function applyDate(next: DateValue | undefined): void {
    const iso = next ? next.toString() : '';
    value = iso;
    onChange?.(iso);
    open = false;
  }

  /**
  - @author arefin
  - @description Sets a relative day offset from the local calendar date
  */
  function pickOffset(days: number): void {
    const base = today(getLocalTimeZone()).add({ days });
    applyDate(base);
  }
</script>

<div class={cn('relative flex items-center', className)}>
  <Popover.Root bind:open>
    <Popover.Trigger
      {id}
      aria-label={ariaLabel ?? placeholder}
      class="flex h-10 min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-sm text-foreground shadow-xs transition-colors hover:border-ring/50 hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span class="flex min-w-0 items-center gap-2">
        <CalendarDays class="size-4 shrink-0 text-muted-foreground" />
        <span class={cn('truncate', !value && 'text-muted-foreground')}>
          {value ? formatShortDate(value) : placeholder}
        </span>
      </span>
    </Popover.Trigger>
    <Popover.Content class="w-auto p-3">
      <div class="mb-2.5 flex flex-wrap gap-1.5 border-b border-border pb-2.5">
        <Button type="button" size="sm" variant="secondary" onclick={() => pickOffset(0)}>Today</Button>
        <Button type="button" size="sm" variant="secondary" onclick={() => pickOffset(1)}>Tomorrow</Button>
        <Button type="button" size="sm" variant="secondary" onclick={() => pickOffset(7)}>+1 Week</Button>
        {#if allowClear && !required && value}
          <Button type="button" size="sm" variant="ghost" onclick={() => applyDate(undefined)}>Clear</Button>
        {/if}
      </div>
      <Calendar value={parsedValue} onValueChange={applyDate} />
      <div class="mt-2.5 flex items-center gap-2 border-t border-border pt-2.5">
        <span class="text-[11px] font-medium text-muted-foreground">Jump:</span>
        <input
          type="date"
          {value}
          aria-label="Exact date"
          onchange={(event) => {
            const next = event.currentTarget.value;
            value = next;
            onChange?.(next);
            if (next) open = false;
          }}
          class="h-8 flex-1 rounded-lg border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
    </Popover.Content>
  </Popover.Root>
  {#if allowClear && !required && value}
    <button
      type="button"
      onclick={() => applyDate(undefined)}
      class="absolute right-2.5 inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
      aria-label="Clear date"
    >
      <X class="size-3.5" />
    </button>
  {/if}
</div>
