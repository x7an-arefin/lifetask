<script lang="ts">
  import { Calendar as CalendarPrimitive } from 'bits-ui';
  import type { DateValue } from '@internationalized/date';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import { cn } from '@shared/utils';

  let {
    value = $bindable<DateValue | undefined>(undefined),
    placeholder = $bindable<DateValue | undefined>(undefined),
    onValueChange,
    weekStartsOn = 1,
    class: className = ''
  }: {
    value?: DateValue | undefined;
    placeholder?: DateValue | undefined;
    onValueChange?: (value: DateValue | undefined) => void;
    weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    class?: string;
  } = $props();
</script>

<CalendarPrimitive.Root
  type="single"
  bind:value
  bind:placeholder
  {onValueChange}
  {weekStartsOn}
  weekdayFormat="short"
  fixedWeeks={true}
  class={cn('w-72 select-none p-1', className)}
>
  {#snippet children({ months, weekdays })}
    <CalendarPrimitive.Header class="mb-3 flex items-center justify-between px-1">
      <CalendarPrimitive.PrevButton
        class="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Previous month"
      >
        <ChevronLeft class="size-4" />
      </CalendarPrimitive.PrevButton>
      <CalendarPrimitive.Heading class="text-sm font-semibold text-foreground" />
      <CalendarPrimitive.NextButton
        class="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Next month"
      >
        <ChevronRight class="size-4" />
      </CalendarPrimitive.NextButton>
    </CalendarPrimitive.Header>

    {#each months as month (month.value.toString())}
      <CalendarPrimitive.Grid class="w-full border-collapse">
        <CalendarPrimitive.GridHead>
          <CalendarPrimitive.GridRow class="grid grid-cols-7 gap-1 pb-1.5">
            {#each weekdays as day (day)}
              <CalendarPrimitive.HeadCell class="text-center text-[11px] font-semibold uppercase text-muted-foreground">
                {day.slice(0, 2)}
              </CalendarPrimitive.HeadCell>
            {/each}
          </CalendarPrimitive.GridRow>
        </CalendarPrimitive.GridHead>
        <CalendarPrimitive.GridBody class="flex flex-col gap-1">
          {#each month.weeks as weekDates (weekDates[0]?.toString())}
            <CalendarPrimitive.GridRow class="grid grid-cols-7 gap-1">
              {#each weekDates as date (date.toString())}
                <CalendarPrimitive.Cell {date} month={month.value} class="p-0 text-center">
                  <CalendarPrimitive.Day
                    class="inline-flex size-9 w-full cursor-pointer items-center justify-center rounded-lg text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground data-[outside-month]:pointer-events-none data-[outside-month]:text-muted-foreground/35 data-[today]:border data-[today]:border-primary/50 data-[selected]:bg-primary data-[selected]:font-semibold data-[selected]:text-primary-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-40"
                  />
                </CalendarPrimitive.Cell>
              {/each}
            </CalendarPrimitive.GridRow>
          {/each}
        </CalendarPrimitive.GridBody>
      </CalendarPrimitive.Grid>
    {/each}
  {/snippet}
</CalendarPrimitive.Root>
