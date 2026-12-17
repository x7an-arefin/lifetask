import { apiRequest, jsonBody } from '@core/services/api.service';
import type { RawAreaRecord } from './areas.model';

export const areasApiService = {
  /**
  - @author arefin
  - @description Fetches all Areas of Life for the authenticated user
  */
  async list(): Promise<RawAreaRecord[]> {
    const response = await apiRequest<{ items?: RawAreaRecord[] }>('/areas?limit=100');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Creates a new Area of Life record
  */
  async create(payload: Record<string, unknown>): Promise<RawAreaRecord> {
    return apiRequest<RawAreaRecord>('/areas', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Updates an existing Area of Life record
  */
  async update(id: string, payload: Record<string, unknown>): Promise<RawAreaRecord> {
    return apiRequest<RawAreaRecord>(`/areas/${id}`, {
      method: 'PATCH',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Deletes an Area of Life record by identifier
  */
  async remove(id: string): Promise<void> {
    await apiRequest(`/areas/${id}`, { method: 'DELETE' });
  }
};
