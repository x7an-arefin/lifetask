<script lang="ts">
  import { onMount } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import Users from '@lucide/svelte/icons/users';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import Cake from '@lucide/svelte/icons/cake';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Badge } from '@shared/ui/badge';
  import { Input } from '@shared/ui/input';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { formatDaysAgo, formatShortDate } from '@shared/formatters/date';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { PeopleService, setPeopleService } from '../data_access/people.service.svelte';
  import PersonFormSheet from './PersonFormSheet.svelte';

  const service = setPeopleService(new PeopleService());

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="PERSONAL CRM"
  title="People & Relationships"
  description="Proactively nurture friendships and family ties with natural-language reconnect reminders."
>
  {#snippet actions()}
    <Button onclick={() => service.openCreate()}>
      <Plus class="size-4" />
      Add Person
    </Button>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if service.items.length === 0}
  <EmptyState
    icon={Users}
    title="No contacts added yet"
    description="Add close friends, family, or mentors to keep reconnect rhythms and shared memories."
  >
    {#snippet action()}
      <Button onclick={() => service.openCreate()}>
        <Plus class="size-4" />
        Add First Person
      </Button>
    {/snippet}
  </EmptyState>
{:else}
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
    <div class="flex flex-col gap-5 lg:col-span-7">
      {#each service.groupedCategories as group (group.key)}
        <section class="flex flex-col gap-2.5">
          <div class="flex items-center gap-2">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{group.label}</h3>
            <Badge variant="outline">{group.contacts.length}</Badge>
          </div>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {#each group.contacts as person (person.id)}
              {@const swatch = getSwatchClasses(person.avatarColor)}
              {@const active = service.selectedContact?.id === person.id}
              <button
                type="button"
                onclick={() => service.selectContact(person.id)}
                class="flex items-center gap-3.5 rounded-xl border p-4 text-left transition-colors {active
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-card hover:bg-accent/40'}"
              >
                <div class="flex size-11 shrink-0 items-center justify-center rounded-xl border text-base font-bold {swatch.bgClass} {swatch.borderClass} {swatch.textClass}">
                  {person.firstName.charAt(0).toUpperCase()}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <p class="font-reflection truncate text-lg text-foreground">
                      {person.firstName} {person.lastName}
                    </p>
                    {#if person.isOverdue}
                      <Badge variant="destructive">{person.overdueDays}D AGO</Badge>
                    {/if}
                  </div>
                  <p class="text-xs text-muted-foreground">
                    {person.reconnectCadence || 'No cadence'}
                  </p>
                </div>
              </button>
            {/each}
          </div>
        </section>
      {/each}
    </div>

    <div class="lg:col-span-5">
      {#if service.selectedContact}
        {@const person = service.selectedContact}
        {@const memories = service.memoriesByContact[person.id] ?? []}
        <Card.Root>
          <Card.Header class="border-b border-border/70 pb-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="font-reflection text-3xl text-foreground">
                  {person.firstName} {person.lastName}
                </h2>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  <Badge variant="secondary">{person.category}</Badge>
                  <Badge variant="outline">{person.intention.replaceAll('_', ' ')}</Badge>
                </div>
              </div>
              <div class="flex items-center gap-1">
                <Button size="sm" variant="ghost" onclick={() => service.openEdit(person)} aria-label="Edit contact">
                  <Pencil class="size-4" />
                </Button>
                <Button size="sm" variant="ghost" onclick={() => service.deleteContact(person.id)} aria-label="Delete contact">
                  <Trash2 class="size-4 text-destructive" />
                </Button>
              </div>
            </div>
          </Card.Header>
          <Card.Content class="flex flex-col gap-5 pt-5">
            <div class="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-3.5">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">We Last Connected</p>
                  <p class="mt-0.5 text-sm font-medium text-foreground">{formatDaysAgo(person.lastConnectedAt)}</p>
                </div>
                <Button size="sm" onclick={() => service.reconnectToday(person.id)}>
                  <RefreshCw class="size-3.5" />
                  Reconnect Today
                </Button>
              </div>
              {#if person.nextReconnectAt}
                <div class="border-t border-border/60 pt-2.5 text-xs">
                  <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Reconnect Around: </span>
                  <span class={person.isOverdue ? 'font-semibold text-destructive' : 'font-medium text-foreground'}>
                    {formatShortDate(new Date(person.nextReconnectAt).toISOString().slice(0, 10))}
                    {person.isOverdue ? ` (${person.overdueDays} days overdue)` : ''}
                  </span>
                </div>
              {/if}
            </div>

            {#if person.birthday}
              <div class="flex items-center gap-2 text-xs text-muted-foreground">
                <Cake class="size-4 text-primary" />
                <span>Birthday: {formatShortDate(person.birthday)}</span>
              </div>
            {/if}

            {#if Object.keys(person.customFields).length > 0}
              <div class="space-y-2">
                <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Details</p>
                <div class="grid grid-cols-1 gap-2">
                  {#each Object.entries(person.customFields) as [key, val]}
                    <div class="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs">
                      <span class="font-medium text-muted-foreground">{key}</span>
                      <span class="text-foreground">{val}</span>
                    </div>
                  {/each}
                </div>
              </div>
            {/if}

            <div class="space-y-3">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Notes & Memories</p>
              <form
                onsubmit={(event) => {
                  event.preventDefault();
                  service.addMemory(person.id);
                }}
                class="flex items-center gap-2"
              >
                <Input bind:value={service.newMemoryText} placeholder="Log a conversation or shared memory..." />
                <Button type="submit" size="sm">Add</Button>
              </form>
              <div class="flex flex-col gap-2">
                {#each memories as mem (mem.id)}
                  <div class="rounded-lg border border-border/70 bg-background/60 p-3 text-xs">
                    <p class="text-foreground">{mem.content}</p>
                    <p class="mt-1 text-[10px] text-muted-foreground">{formatShortDate(mem.memoryDate)}</p>
                  </div>
                {/each}
              </div>
            </div>
          </Card.Content>
        </Card.Root>
      {/if}
    </div>
  </div>
{/if}

<PersonFormSheet />
