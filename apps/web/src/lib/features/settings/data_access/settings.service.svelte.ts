import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { settingsApiService } from './settings-api.service';
import type { CalendarConnectionItem, UserPreferencesModel } from './settings.model';

export class SettingsService {
  preferences = $state<UserPreferencesModel>({
    appearance: 'dark',
    defaultTaskTimeBlockMinutes: 60,
    defaultFocusMinutes: 25,
    wipLimit: 5,
    highlightNextUrgent: true,
    showAreaBadges: true,
    timerBellEnabled: true,
    extractTaskLinks: true,
    dimSidebarWhenIdle: true,
    habitGridDensity: 'comfortable',
    moodTimeframe: 'last_30_days',
    journalPinLocked: false,
    contactsPinLocked: false,
    syncMode: 'cloud',
    timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC'
  });
  calendars = $state<CalendarConnectionItem[]>([]);
  connectionName = $state('');
  calendarUrl = $state('');
  loading = $state(true);
  savingPrefs = $state(false);
  savingCalendar = $state(false);

  /**
  - @author arefin
  - @description Loads user preferences and connected external calendars
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const [prefs, cals] = await Promise.all([
        settingsApiService.getPreferences(),
        settingsApiService.listCalendars()
      ]);
      if (prefs) this.preferences = { ...this.preferences, ...prefs };
      this.calendars = cals;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load settings');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Persists workspace preferences to the backend API
  */
  async savePreferences(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.savingPrefs = true;
    const { id, defaultTaskTimeBlockMinutes, defaultFocusMinutes, wipLimit, highlightNextUrgent, timerBellEnabled } = this.preferences;
    try {
      const saved = await settingsApiService.savePreferences(id, {
        ...(id ? {defaultTaskTimeBlockMinutes, defaultFocusMinutes, wipLimit, highlightNextUrgent, timerBellEnabled} : { ...this.preferences, lightAccentColor: 'blue', weatherUnit: 'celsius' })
      });
      this.preferences = { ...this.preferences, ...saved };
      toast.success('Preferences saved');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save preferences');
    } finally {
      this.savingPrefs = false;
    }
  }

  /**
  - @author arefin
  - @description Connects a new read-only ICS or CalDAV calendar feed
  */
  async addCalendar(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!this.connectionName.trim() || !this.calendarUrl.trim()) return;
    this.savingCalendar = true;
    try {
      const created = await settingsApiService.addCalendar(
        this.connectionName.trim(),
        this.calendarUrl.trim()
      );
      this.calendars = [...this.calendars, created];
      this.connectionName = '';
      this.calendarUrl = '';
      toast.success('Calendar connected');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to connect calendar');
    } finally {
      this.savingCalendar = false;
    }
  }

  /**
  - @author arefin
  - @description Removes a connected external calendar
  */
  async removeCalendar(id: string): Promise<void> {
    try {
      await settingsApiService.removeCalendar(id);
      this.calendars = this.calendars.filter((item) => item.id !== id);
      toast.success('Calendar disconnected');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to remove calendar');
    }
  }
}

export const [getSettingsService, setSettingsService] = createContext<SettingsService>();
