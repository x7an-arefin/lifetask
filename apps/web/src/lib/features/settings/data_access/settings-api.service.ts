import { apiRequest, jsonBody } from '@core/services/api.service';
import type { CalendarConnectionItem, UserPreferencesModel } from './settings.model';

export const settingsApiService = {
  /**
  - @author arefin
  - @description Fetches stored user preferences
  */
  async getPreferences(): Promise<UserPreferencesModel | null> {
    const response = await apiRequest<{ items?: UserPreferencesModel[] }>('/user-preferences?limit=1');
    return response.items?.[0] ?? null;
  },

  /**
  - @author arefin
  - @description Creates or updates user preferences
  */
  async savePreferences(id: string | undefined, payload: Record<string, unknown>): Promise<UserPreferencesModel> {
    if (id) {
      return apiRequest<UserPreferencesModel>(`/user-preferences/${id}`, {
        method: 'PATCH',
        body: jsonBody(payload)
      });
    }
    return apiRequest<UserPreferencesModel>('/user-preferences', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Lists connected external calendars
  */
  async listCalendars(): Promise<CalendarConnectionItem[]> {
    const response = await apiRequest<{ items?: CalendarConnectionItem[] }>('/calendar-connections?limit=100');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Adds a read-only ICS or CalDAV calendar connection
  */
  async addCalendar(displayName: string, calendarUrl: string): Promise<CalendarConnectionItem> {
    return apiRequest<CalendarConnectionItem>('/calendar-connections', {
      method: 'POST',
      body: jsonBody({
        provider: 'ics',
        displayName,
        encryptedCredentials: null,
        calendarUrl,
        color: 'blue',
        syncMode: 'manual',
        readOnly: true,
        isEnabled: true,
        lastSyncedAt: null,
        isEncrypted: false,
        encryptionNonce: null
      })
    });
  },

  /**
  - @author arefin
  - @description Removes a connected calendar
  */
  async removeCalendar(id: string): Promise<void> {
    await apiRequest(`/calendar-connections/${id}`, { method: 'DELETE' });
  }
};
