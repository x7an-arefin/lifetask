<script lang="ts">
  import { onMount } from 'svelte';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import Calendar from '@lucide/svelte/icons/calendar';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { Switch } from '@shared/ui/switch';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { SettingsService, setSettingsService } from '../data_access/settings.service.svelte';

  const service = setSettingsService(new SettingsService());

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="SECURITY & PREFERENCES"
  title="Settings"
  description="Configure ADHD focus guardrails, PIN locks, sync modes, and read-only calendar feeds."
>
  {#snippet actions()}
    <Badge variant="success">
      <ShieldCheck class="size-3.5" />
      END-TO-END ENCRYPTED
    </Badge>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={4} />
{:else}
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
    <div class="lg:col-span-7">
      <Card.Root>
        <Card.Header>
          <Card.Title>Workspace Preferences</Card.Title>
        </Card.Header>
        <Card.Content>
          <form onsubmit={(event) => service.savePreferences(event)} class="flex flex-col gap-5">
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div class="flex flex-col gap-2">
                <Label for="pref-block">Default Block (min)</Label>
                <Input id="pref-block" type="number" min="5" max="480" bind:value={service.preferences.defaultTaskTimeBlockMinutes} />
              </div>
              <div class="flex flex-col gap-2">
                <Label for="pref-focus">Focus Timer (min)</Label>
                <Input id="pref-focus" type="number" min="5" max="180" bind:value={service.preferences.defaultFocusMinutes} />
              </div>
              <div class="flex flex-col gap-2">
                <Label for="pref-wip">WIP Limit</Label>
                <Input id="pref-wip" type="number" min="0" max="100" bind:value={service.preferences.wipLimit} />
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                <Label for="pref-urgent" class="cursor-pointer">Bold Next Urgent Task</Label>
                <Switch id="pref-urgent" bind:checked={service.preferences.highlightNextUrgent} />
              </div>
              <div class="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                <Label for="pref-bell" class="cursor-pointer">Timer Completion Bell</Label>
                <Switch id="pref-bell" bind:checked={service.preferences.timerBellEnabled} />
              </div>
              <div class="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                <Label for="pref-journal-pin" class="cursor-pointer">Journal PIN Lock</Label>
                <Switch id="pref-journal-pin" bind:checked={service.preferences.journalPinLocked} />
              </div>
              <div class="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                <Label for="pref-crm-pin" class="cursor-pointer">People PIN Lock</Label>
                <Switch id="pref-crm-pin" bind:checked={service.preferences.contactsPinLocked} />
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <Label for="pref-sync">Sync Mode</Label>
              <select
                id="pref-sync"
                bind:value={service.preferences.syncMode}
                class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="cloud">Encrypted Cloud Sync</option>
                <option value="self_hosted">Self-Hosted Docker Sync</option>
                <option value="local_only">Local-Only Vault</option>
              </select>
            </div>

            <div class="flex justify-end">
              <Button type="submit" disabled={service.savingPrefs}>
                {#if service.savingPrefs}
                  <LoaderCircle class="size-4 animate-spin" />
                {/if}
                Save Preferences
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card.Root>
    </div>

    <div class="flex flex-col gap-6 lg:col-span-5">
      <Card.Root>
        <Card.Header>
          <Card.Title class="flex items-center gap-2 text-sm">
            <Calendar class="size-4 text-primary" />
            Connected Calendars (ICS / CalDAV)
          </Card.Title>
        </Card.Header>
        <Card.Content class="flex flex-col gap-4">
          <form onsubmit={(event) => service.addCalendar(event)} class="flex flex-col gap-3">
            <Input bind:value={service.connectionName} placeholder="Calendar name (e.g., Work)" required />
            <Input bind:value={service.calendarUrl} placeholder="https://.../calendar.ics" required />
            <Button type="submit" variant="secondary" disabled={service.savingCalendar}>
              {#if service.savingCalendar}
                <LoaderCircle class="size-4 animate-spin" />
              {:else}
                <Plus class="size-4" />
              {/if}
              Connect Read-Only Feed
            </Button>
          </form>

          {#if service.calendars.length > 0}
            <div class="divide-y divide-border/60 rounded-lg border border-border">
              {#each service.calendars as cal (cal.id)}
                <div class="flex items-center justify-between px-3 py-2.5 text-xs">
                  <div class="min-w-0">
                    <p class="truncate font-medium text-foreground">{cal.displayName}</p>
                    <p class="truncate text-muted-foreground">{cal.provider.toUpperCase()} · Read-only</p>
                  </div>
                  <Button size="sm" variant="ghost" onclick={() => service.removeCalendar(cal.id)} aria-label="Disconnect calendar">
                    <Trash2 class="size-3.5 text-destructive" />
                  </Button>
                </div>
              {/each}
            </div>
          {/if}
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title class="text-sm">Zero-Knowledge Encryption</Card.Title>
        </Card.Header>
        <Card.Content class="text-xs leading-relaxed text-muted-foreground">
          Powered by NaCl (Curve25519, XSalsa20, Poly1305, Argon2id). Your master password derives your decryption key locally with zero server backdoors.
        </Card.Content>
      </Card.Root>
    </div>
  </div>
{/if}
