import { apiRequest, jsonBody } from '@core/services/api.service';
import type { ContactMemoryItem, RawContactRecord } from './people.model';

export const peopleApiService = {
  /**
  - @author arefin
  - @description Fetches all contacts in the Personal CRM
  */
  async list(): Promise<RawContactRecord[]> {
    const response = await apiRequest<{ items?: RawContactRecord[] }>('/contacts?limit=100');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Creates a new contact profile
  */
  async create(payload: Record<string, unknown>): Promise<RawContactRecord> {
    return apiRequest<RawContactRecord>('/contacts', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Updates an existing contact profile
  */
  async update(id: string, payload: Record<string, unknown>): Promise<RawContactRecord> {
    return apiRequest<RawContactRecord>(`/contacts/${id}`, {
      method: 'PATCH',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Logs a reconnection today and resets the contact's reconnect countdown
  */
  async reconnectToday(contactId: string): Promise<void> {
    await apiRequest(`/crm-actions/contacts/${contactId}/reconnect`, {
      method: 'POST',
      body: jsonBody({})
    });
  },

  /**
  - @author arefin
  - @description Deletes a contact profile
  */
  async remove(id: string): Promise<void> {
    await apiRequest(`/contacts/${id}`, { method: 'DELETE' });
  },

  /**
  - @author arefin
  - @description Lists shared memories logged for a contact
  */
  async listMemories(contactId: string): Promise<ContactMemoryItem[]> {
    const response = await apiRequest<{ items?: ContactMemoryItem[] }>(
      `/contact-memories?contactId=${encodeURIComponent(contactId)}&limit=50`
    );
    return (response.items ?? []).filter((item) => item.contactId === contactId);
  },

  /**
  - @author arefin
  - @description Adds a shared memory or conversation note for a contact
  */
  async addMemory(contactId: string, content: string, memoryDate: string): Promise<ContactMemoryItem> {
    return apiRequest<ContactMemoryItem>('/contact-memories', {
      method: 'POST',
      body: jsonBody({
        contactId,
        content,
        memoryDate,
        kind: 'memory',
        isHappyMemory: false,
        isEncrypted: false,
        encryptionNonce: null
      })
    });
  }
};
