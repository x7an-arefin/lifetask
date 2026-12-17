<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { onMount } from 'svelte';
  import { apiRequest } from '@core/services/api.service';
  let overview = $state<Record<string, unknown> | null>(null);
  let error = $state('');
  let exporting = $state(false);
  type Preferences = { id?: string; appearance: string; defaultTaskTimeBlockMinutes: number; defaultFocusMinutes: number; wipLimit: number; highlightNextUrgent: boolean; showAreaBadges: boolean; timerBellEnabled: boolean; extractTaskLinks: boolean; dimSidebarWhenIdle: boolean; habitGridDensity: string; moodTimeframe: string; journalPinLocked: boolean; contactsPinLocked: boolean; syncMode: string; timezone: string };
  let preferences = $state<Preferences>({ appearance: 'dark', defaultTaskTimeBlockMinutes: 25, defaultFocusMinutes: 25, wipLimit: 5, highlightNextUrgent: true, showAreaBadges: true, timerBellEnabled: true, extractTaskLinks: false, dimSidebarWhenIdle: false, habitGridDensity: 'comfortable', moodTimeframe: 'month', journalPinLocked: false, contactsPinLocked: false, syncMode: 'cloud', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  let preferenceSaving = $state(false);
  let preferenceStatus = $state('');
  type CalendarConnection = { id: string; provider: string; displayName: string; calendarUrl: string | null; isEnabled: boolean; syncMode: string };
  let calendarConnections = $state<CalendarConnection[]>([]);
  let connectionName = $state('');
  let calendarUrl = $state('');
  let connectionBusy = $state(false);

  /**
  - @author arefin
  - @description Fetches the API workspace summary for account and sync settings
  */
  async function loadOverview() {
    try {
      overview = await apiRequest<Record<string, unknown>>('/workspace-sync/overview');
      const result = await apiRequest<{ items?: Preferences[] }>('/user-preferences?limit=1');
      if (result.items?.[0]) preferences = { ...preferences, ...result.items[0] };
      const calendars = await apiRequest<{ items?: CalendarConnection[] }>('/calendar-connections?limit=100');
      calendarConnections = calendars.items ?? [];
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Settings could not be loaded.';
    }
  }

  /**
  - @author arefin
  - @description Adds a read-only ICS calendar source to the authenticated workspace
  */
  async function addCalendarConnection(event: SubmitEvent) {
    event.preventDefault();
    connectionBusy = true;
    try {
      await apiRequest('/calendar-connections', { method: 'POST', body: JSON.stringify({ provider: 'ics', displayName: connectionName.trim(), encryptedCredentials: null, calendarUrl: calendarUrl.trim(), color: 'violet', syncMode: 'manual', readOnly: true, isEnabled: true, lastSyncedAt: null, isEncrypted: false, encryptionNonce: null }) });
      connectionName = '';
      calendarUrl = '';
      const calendars = await apiRequest<{ items?: CalendarConnection[] }>('/calendar-connections?limit=100');
      calendarConnections = calendars.items ?? [];
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Calendar connection could not be saved.';
    } finally {
      connectionBusy = false;
    }
  }

  /**
  - @author arefin
  - @description Removes a calendar source from the workspace after explicit confirmation
  */
  async function removeCalendarConnection(id: string) {
    if (!confirm('Remove this calendar connection?')) return;
    try {
      await apiRequest(`/calendar-connections/${id}`, { method: 'DELETE' });
      calendarConnections = calendarConnections.filter((connection) => connection.id !== id);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Calendar connection could not be removed.';
    }
  }

  /**
  - @author arefin
  - @description Persists the workspace display and productivity preferences through the settings API
  */
  async function savePreferences(event: SubmitEvent) {
    event.preventDefault();
    preferenceSaving = true;
    preferenceStatus = '';
    const { id, ...values } = preferences;
    const body = { ...values, lightAccentColor: 'violet', journalPinHash: null, contactsPinHash: null, syncServerUrl: null, weatherLocation: null, weatherUnit: 'celsius' };
    try {
      if (preferences.id) await apiRequest(`/user-preferences/${preferences.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      else {
        const created = await apiRequest<Preferences>('/user-preferences', { method: 'POST', body: JSON.stringify(body) });
        preferences = { ...preferences, id: created.id };
      }
      preferenceStatus = 'Preferences saved.';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Preferences could not be saved.';
    } finally {
      preferenceSaving = false;
    }
  }

  /**
  - @author arefin
  - @description Downloads a user-scoped workspace archive from the API
  */
  async function exportWorkspace() {
    exporting = true;
    try {
      const response = await fetch('/workspace-sync/export', { credentials: 'include' });
      if (!response.ok) throw new Error('Your export could not be prepared.');
      const archive = await response.blob();
      const href = URL.createObjectURL(archive);
      const link = document.createElement('a');
      link.href = href;
      link.download = 'lifetask-workspace.json';
      link.click();
      URL.revokeObjectURL(href);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Export failed.';
    } finally {
      exporting = false;
    }
  }

  /**
  - @author arefin
  - @description Signs out of the current account and redirects to the sign-in screen
  */
  async function signOut() {
    await fetch('/api/auth/sign-out', { method: 'POST', credentials: 'include' });
    location.href = '/signin';
  }

  onMount(loadOverview);
</script>

<svelte:head><title>Settings · LifeTask</title></svelte:head>
<div class="settings"><div class="eyebrow">MAKE IT YOURS</div><h1>Settings</h1><p class="subtitle">Your workspace, your preferences, your data.</p>{#if error}<div class="error">{error} <a href="/signin">Sign in to continue</a></div>{/if}<section class="setting-card"><div class="setting-icon"><AppIcon name="areas" /></div><div class="setting-copy"><strong>Your workspace</strong><span>{overview ? 'Connected to your LifeTask account' : 'Securely synced with your API account'}</span></div><span class="status"><i></i> {overview ? 'Connected' : 'Checking'}</span></section><section class="setting-card"><div class="setting-icon"><AppIcon name="external" /></div><div class="setting-copy"><strong>Export your data</strong><span>Download a portable copy of your LifeTask workspace.</span></div><button class="action" onclick={exportWorkspace} disabled={exporting}>{exporting ? 'Preparing…' : 'Export archive'}</button></section><section class="setting-card"><div class="setting-icon"><AppIcon name="security" /></div><div class="setting-copy"><strong>Encryption readiness</strong><span>{overview?.vaultConfigured ? 'An encryption vault is registered for this account.' : 'End-to-end encryption has not been set up; sensitive content is not yet encrypted by the web client.'}</span></div><span class="status">Session protected</span></section><form class="preferences" onsubmit={savePreferences}><header><div><strong>Workspace preferences</strong><span>Personalize focus, task planning, and daily summaries.</span></div><button disabled={preferenceSaving}>{preferenceSaving ? 'Saving…' : 'Save preferences'}</button></header><div class="preference-grid"><label>Appearance<select bind:value={preferences.appearance}><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></label><label>Focus session minutes<input type="number" min="1" max="240" bind:value={preferences.defaultFocusMinutes} /></label><label>Default time block minutes<input type="number" min="5" max="480" bind:value={preferences.defaultTaskTimeBlockMinutes} /></label><label>Active task WIP limit<input type="number" min="0" max="500" bind:value={preferences.wipLimit} /></label><label>Habit grid density<select bind:value={preferences.habitGridDensity}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label><label>Wellbeing timeframe<select bind:value={preferences.moodTimeframe}><option value="week">Week</option><option value="month">Month</option><option value="quarter">Quarter</option><option value="year">Year</option></select></label><label>Timezone<input bind:value={preferences.timezone} required /></label></div><div class="preference-toggles"><label><input type="checkbox" bind:checked={preferences.highlightNextUrgent} /> Highlight urgent next tasks</label><label><input type="checkbox" bind:checked={preferences.showAreaBadges} /> Show area badges</label><label><input type="checkbox" bind:checked={preferences.timerBellEnabled} /> Timer completion sound</label><label><input type="checkbox" bind:checked={preferences.extractTaskLinks} /> Extract task links</label><label><input type="checkbox" bind:checked={preferences.dimSidebarWhenIdle} /> Dim sidebar when idle</label></div>{#if preferenceStatus}<p class="preference-status">{preferenceStatus}</p>{/if}</form><section class="calendar-settings"><header><div><strong>Calendar connections</strong><p>Add a read-only ICS feed. Calendar source URLs may be sensitive; they are stored without client-side encryption.</p></div></header><form onsubmit={addCalendarConnection}><label>Calendar name<input bind:value={connectionName} placeholder="Personal calendar" required maxlength="255" /></label><label>ICS calendar URL<input bind:value={calendarUrl} type="url" placeholder="https://…" required maxlength="1000" /></label><button disabled={connectionBusy}>{connectionBusy ? 'Adding…' : 'Add calendar'}</button></form>{#if calendarConnections.length}<ul>{#each calendarConnections as connection (connection.id)}<li><span><strong>{connection.displayName}</strong><small>{connection.provider} · {connection.isEnabled ? 'Enabled' : 'Paused'}</small></span><button aria-label="Remove {connection.displayName}" onclick={() => removeCalendarConnection(connection.id)}>Remove</button></li>{/each}</ul>{:else}<p class="calendar-empty">No calendar sources connected yet.</p>{/if}</section><section class="danger-card"><div><strong>Sign out</strong><p>End your current session on this device.</p></div><button class="signout" onclick={signOut}>Sign out</button></section></div>

<style>
.calendar-settings{margin:20px 0;padding:18px;background:#191b24;border:1px solid #2b2d37;border-radius:11px}.calendar-settings header strong{font-size:12px}.calendar-settings header p,.calendar-empty{font-size:10px;line-height:1.6;color:#9294a3}.calendar-settings form{display:grid;grid-template-columns:1fr 1.6fr auto;align-items:end;gap:9px}.calendar-settings form label{display:grid;gap:6px;font-size:9px;color:#aaaab8}.calendar-settings form input{height:35px;min-width:0;padding:0 8px;background:#20222c;color:#eee;border:1px solid #353743;border-radius:7px;font-size:9px}.calendar-settings form button,.calendar-settings li button{height:34px;padding:0 10px;border:1px solid #3a3b49;background:#252632;color:#d1d1dc;border-radius:7px;font-size:9px;white-space:nowrap}.calendar-settings ul{list-style:none;padding:0;margin:12px 0 0}.calendar-settings li{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid #2b2d37}.calendar-settings li strong,.calendar-settings li small{display:block}.calendar-settings li strong{font-size:10px}.calendar-settings li small{font-size:8px;color:#9294a3;margin-top:4px}.calendar-settings li button{color:#f0aaa3;border-color:#654049}.preferences{margin:20px 0;padding:18px;background:#191b24;border:1px solid #2b2d37;border-radius:11px}.preferences>header{display:flex;justify-content:space-between;align-items:center;gap:14px}.preferences>header strong,.preferences>header span{display:block}.preferences>header strong{font-size:12px}.preferences>header span{font-size:10px;color:#9294a3;margin-top:5px}.preferences>header button{height:34px;padding:0 11px;border:0;border-radius:7px;background:#8580ee;color:white;font-size:10px;white-space:nowrap}.preference-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:17px}.preference-grid label{display:grid;gap:6px;font-size:10px;color:#a7a9b6}.preference-grid input,.preference-grid select{height:35px;padding:0 9px;background:#20222c;color:#eee;border:1px solid #353743;border-radius:7px;font-size:10px}.preference-toggles{display:flex;flex-wrap:wrap;gap:12px 18px;margin-top:15px}.preference-toggles label{display:flex;align-items:center;gap:6px;color:#b7b8c4;font-size:9px}.preference-status{font-size:10px;color:#8fceae;margin-bottom:0}.settings{max-width:900px;padding:50px clamp(22px,5vw,72px);margin:auto}.eyebrow{font-size:10px;color:#9691f4;letter-spacing:.14em;font-weight:700}.settings h1{font-size:35px;letter-spacing:-.04em;margin:11px 0 7px}.subtitle{font-size:12px;color:#9294a2;margin:0 0 28px}.setting-card,.danger-card{min-height:83px;display:flex;align-items:center;gap:14px;padding:16px;background:#191b24;border:1px solid #2b2d37;border-radius:11px;margin-bottom:11px}.setting-icon{width:37px;height:37px;border-radius:10px;background:#292744;color:#aaa5ff;display:grid;place-items:center;font-size:17px}.setting-copy{flex:1}.setting-copy strong,.setting-copy span{display:block}.setting-copy strong,.danger-card strong{font-size:12px}.setting-copy span,.danger-card p{font-size:10px;color:#9294a3;margin-top:6px}.status{font-size:9px;color:#8fceae;white-space:nowrap}.status i{display:inline-block;height:6px;width:6px;background:#78c6a7;border-radius:50%;margin-right:4px}.action,.signout{height:35px;border-radius:7px;background:#252632;border:1px solid #3a3b49;color:#d1d1dc;font-size:10px;padding:0 12px;white-space:nowrap}.action:hover{border-color:#827df0}.action:disabled{opacity:.6}.danger-card{margin-top:25px;justify-content:space-between;border-color:#472d33}.danger-card p{margin-bottom:0}.signout{border-color:#654049;color:#f0aaa3}.error{padding:12px;background:#332326;border:1px solid #573138;border-radius:8px;color:#f0aaa3;font-size:10px;margin-bottom:14px}.error a{color:#d0aaff;margin-left:5px}@media(max-width:540px){.settings{padding:34px 17px}.setting-card{flex-wrap:wrap}.action{margin-left:51px}.status{margin-left:51px}}
</style>
