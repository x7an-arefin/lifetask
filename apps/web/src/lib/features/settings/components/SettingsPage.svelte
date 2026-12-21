<script lang="ts">
  import { onMount } from 'svelte';
  import Calendar from '@lucide/svelte/icons/calendar';
  import Laptop from '@lucide/svelte/icons/laptop';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Migration from '@core/vault/Migration.svelte';
  import { lock, vault } from '@core/vault/vault.svelte';
  import { WELLBEING_TIMEFRAMES } from '@features/habits/data_access/habits.model';
  import DurationPicker from '@shared/components/DurationPicker.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { Switch } from '@shared/ui/switch';
  import { SettingsService, setSettingsService } from '../data_access/settings.service.svelte';
  import CalendarFeedFormSheet from './CalendarFeedFormSheet.svelte';

  const service = setSettingsService(new SettingsService());

  const appearanceOptions = [
    { value: 'dark', label: 'Dark Mode', description: 'Low-glare focused workspace' },
    { value: 'light', label: 'Light Mode', description: 'Crisp editorial paper aesthetic' },
    { value: 'system', label: 'Match OS System', description: 'Follow device theme automatically' }
  ];

  const densityOptions = [
    { value: 'comfortable', label: 'Comfortable', description: 'Spacious touch targets' },
    { value: 'compact', label: 'Compact', description: 'More days visible in the matrix' }
  ];

  const timeframeOptions = WELLBEING_TIMEFRAMES.map((item) => ({
    value: item.value,
    label: item.label
  }));

  const timezoneOptions = $derived.by(() => {
    const base = [
      'UTC',
      'America/New_York',
      'America/Chicago',
      'America/Los_Angeles',
      'Europe/London',
      'Europe/Berlin',
      'Asia/Dhaka',
      'Asia/Tokyo',
      'Asia/Singapore',
      'Australia/Sydney'
    ];
    const current = service.preferences.timezone;
    const unique = current && !base.includes(current) ? [current, ...base] : base;
    return unique.map((tz) => ({ value: tz, label: tz }));
  });

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="SECURITY & PREFERENCES"
  title="Settings"
  description="Configure ADHD focus guardrails, vault protection, workspace ergonomics, and read-only calendar feeds."
>
  {#snippet actions()}
    {#if vault.record}
      <Button onclick={lock}>Lock vault</Button>
    {:else}
      <Button onclick={() => (vault.setup = true)}>Set up vault</Button>
    {/if}
  {/snippet}
</PageHeader>
{#if vault.record}
  <Migration />
{/if}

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
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="flex flex-col gap-2">
                <Label for="pref-appearance">Theme Appearance</Label>
                <SelectField id="pref-appearance" bind:value={service.preferences.appearance} options={appearanceOptions} />
              </div>
              <div class="flex flex-col gap-2">
                <Label for="pref-timezone">Timezone</Label>
                <SelectField
                  id="pref-timezone"
                  bind:value={service.preferences.timezone}
                  options={timezoneOptions}
                  searchable={true}
                />
              </div>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div class="flex flex-col gap-2">
                <Label for="pref-block">Default Block</Label>
                <DurationPicker
                  id="pref-block"
                  bind:value={service.preferences.defaultTaskTimeBlockMinutes}
                  presets={[30, 45, 60, 90]}
                />
              </div>
              <div class="flex flex-col gap-2">
                <Label for="pref-focus">Focus Timer</Label>
                <DurationPicker
                  id="pref-focus"
                  bind:value={service.preferences.defaultFocusMinutes}
                  presets={[15, 25, 45, 60]}
                />
              </div>
              <div class="flex flex-col gap-2">
                <Label for="pref-wip">WIP Limit</Label>
                <Input id="pref-wip" type="number" min="0" max="100" bind:value={service.preferences.wipLimit} />
              </div>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="flex flex-col gap-2">
                <Label for="pref-density">Habit Matrix Density</Label>
                <SelectField id="pref-density" bind:value={service.preferences.habitGridDensity} options={densityOptions} />
              </div>
              <div class="flex flex-col gap-2">
                <Label for="pref-mood-window">Default Mood Window</Label>
                <SelectField id="pref-mood-window" bind:value={service.preferences.moodTimeframe} options={timeframeOptions} />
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
                <Label for="pref-badges" class="cursor-pointer">Show Area Badge Counts</Label>
                <Switch id="pref-badges" bind:checked={service.preferences.showAreaBadges} />
              </div>
              <div class="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                <Label for="pref-links" class="cursor-pointer">Extract Task Links</Label>
                <Switch id="pref-links" bind:checked={service.preferences.extractTaskLinks} />
              </div>
            </div>

            <p class="text-xs text-muted-foreground">
              Individual PIN switches are unavailable. Use the workspace vault to protect sensitive text across all modules.
            </p>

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
        <Card.Header class="flex flex-row flex-wrap items-center justify-between gap-2">
          <Card.Title class="flex items-center gap-2 text-sm">
            <Calendar class="size-4 shrink-0 text-primary" />
            <span>Connected Calendars (ICS / CalDAV)</span>
          </Card.Title>
          <Button size="sm" variant="secondary" class="shrink-0 whitespace-nowrap" onclick={() => service.openCreateCalendar()}>
            <Plus class="size-3.5" />
            Add Calendar Feed
          </Button>
        </Card.Header>
        <Card.Content class="flex flex-col gap-4">
          {#if service.calendars.length === 0}
            <p class="text-xs text-muted-foreground">
              No read-only calendar feeds connected yet. Subscribe to work or personal ICS links in a right-side sheet.
            </p>
          {:else}
            <div class="divide-y divide-border/60 rounded-lg border border-border">
              {#each service.calendars as cal (cal.id)}
                <div class="flex items-center justify-between px-3 py-2.5 text-xs">
                  <div class="min-w-0">
                    <p class="truncate font-medium text-foreground">{cal.displayName}</p>
                    <p class="truncate text-muted-foreground">{cal.provider.toUpperCase()} · Read-only</p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onclick={() => service.removeCalendar(cal.id)}
                    aria-label="Disconnect calendar"
                  >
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
          <Card.Title class="flex items-center gap-2 text-sm">
            <Laptop class="size-4 text-primary" />
            Sync Devices ({service.syncDevices.length})
          </Card.Title>
        </Card.Header>
        <Card.Content class="space-y-2">
          {#if service.syncDevices.length === 0}
            <p class="text-xs text-muted-foreground">No additional sync devices registered yet.</p>
          {:else}
            {#each service.syncDevices as dev (dev.id)}
              <div class="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs">
                <span class="font-medium text-foreground">{dev.deviceName || dev.id}</span>
                <Badge variant="outline">{dev.platform || 'Web'}</Badge>
              </div>
            {/each}
          {/if}
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title class="text-sm">Zero-Knowledge Encryption</Card.Title>
        </Card.Header>
        <Card.Content class="text-xs leading-relaxed text-muted-foreground">
          Powered by AES-256-GCM + PBKDF2 key wrapping with encrypted offline IndexedDB/Cache drafts.
        </Card.Content>
      </Card.Root>
    </div>
  </div>
{/if}

<CalendarFeedFormSheet />
