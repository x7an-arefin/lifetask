<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { getSettingsService } from '../data_access/settings.service.svelte';

  const service = getSettingsService();
</script>

<FormSheet
  bind:open={service.calendarSheetOpen}
  title="Connect Read-Only Calendar"
  description="Subscribe to external ICS or CalDAV calendar events inside your daily planner."
  submitLabel="Connect Read-Only Feed"
  submitting={service.savingCalendar}
  onSubmit={(event) => service.addCalendar(event)}
>
  <div class="flex flex-col gap-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <div class="flex flex-col gap-2">
      <Label for="cal-name">Calendar Display Name</Label>
      <Input
        id="cal-name"
        bind:value={service.connectionName}
        placeholder="Calendar name (e.g., Work)"
        required
      />
    </div>

    <div class="flex flex-col gap-2">
      <Label for="cal-url">ICS / CalDAV Feed URL</Label>
      <Input
        id="cal-url"
        bind:value={service.calendarUrl}
        placeholder="https://.../calendar.ics"
        required
      />
    </div>
  </div>
</FormSheet>
