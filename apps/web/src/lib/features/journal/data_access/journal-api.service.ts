import { apiRequest, jsonBody } from '@core/services/api.service';
import type { JournalEntryItem, JournalStats, JournalTemplateItem } from './journal.model';

export const journalApiService = {
  /**
  - @author arefin
  - @description Updates an existing daily journal reflection template
  */
  async editTemplate(id: string, name: string, content: string): Promise<JournalTemplateItem> {
    return apiRequest(`/journal-templates/${id}`, { method: 'PATCH', body: jsonBody({ name, content }) });
  },

  /**
  - @author arefin
  - @description Fetches journal entries ordered chronologically
  */
  async listEntries(): Promise<JournalEntryItem[]> {
    const response = await apiRequest<{ items?: JournalEntryItem[] }>('/journal-entries?limit=100');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Fetches lifetime journaling telemetry and streak counts
  */
  async getStats(): Promise<JournalStats> {
    return apiRequest<JournalStats>('/journal-insights/stats');
  },

  /**
  - @author arefin
  - @description Fetches happy memories across all years
  */
  async listMemories(): Promise<JournalEntryItem[]> {
    const response = await apiRequest<{ items?: JournalEntryItem[] }>('/journal-insights/memories');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Fetches saved daily reflection templates
  */
  async listTemplates(): Promise<JournalTemplateItem[]> {
    const response = await apiRequest<{ items?: JournalTemplateItem[] }>('/journal-templates?limit=50');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Creates a new journal entry
  */
  async createEntry(payload: Record<string, unknown>): Promise<JournalEntryItem> {
    return apiRequest<JournalEntryItem>('/journal-entries', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Updates an existing journal entry
  */
  async updateEntry(id: string, payload: Record<string, unknown>): Promise<JournalEntryItem> {
    return apiRequest<JournalEntryItem>(`/journal-entries/${id}`, {
      method: 'PATCH',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Deletes a journal entry
  */
  async removeEntry(id: string): Promise<void> {
    await apiRequest(`/journal-entries/${id}`, { method: 'DELETE' });
  },

  /**
  - @author arefin
  - @description Creates a daily reflection prompt template
  */
  async createTemplate(name: string, content: string): Promise<JournalTemplateItem> {
    return apiRequest<JournalTemplateItem>('/journal-templates', {
      method: 'POST',
      body: jsonBody({
        name,
        content,
        isDefault: true,
        isEncrypted: false,
        encryptionNonce: null
      })
    });
  },

  /**
  - @author arefin
  - @description Deletes a daily reflection template
  */
  async removeTemplate(id: string): Promise<void> {
    await apiRequest(`/journal-templates/${id}`, { method: 'DELETE' });
  }
};
