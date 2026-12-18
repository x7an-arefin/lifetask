import { apiRequest, jsonBody } from '@core/services/api.service';
import type { NotebookItem, RawNoteRecord } from './notes.model';

export const notesApiService = {
  async hasNotes(id: string): Promise<boolean> {
    const result = await apiRequest<{ items: unknown[] }>(`/notes/search?notebookId=${id}&limit=1`);
    return result.items.length > 0;
  },

  async renameNotebook(id: string, name: string): Promise<NotebookItem> {
    return apiRequest(`/notebooks/${id}`, { method: 'PATCH', body: jsonBody({ name }) });
  },

  async removeNotebook(id: string): Promise<void> {
    await apiRequest(`/notebooks/${id}`, { method: 'DELETE' });
  },

  /**
  - @author arefin
  - @description Fetches all notebooks for organizing encrypted notes
  */
  async listNotebooks(): Promise<NotebookItem[]> {
    const response = await apiRequest<{ items?: NotebookItem[] }>('/notebooks?limit=100');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Creates a new notebook folder
  */
  async createNotebook(name: string, color = 'blue'): Promise<NotebookItem> {
    return apiRequest<NotebookItem>('/notebooks', {
      method: 'POST',
      body: jsonBody({
        name,
        color,
        sortBy: 'updatedAt',
        sortOrder: 0,
        sortOrderDir: 'desc',
        isPinLocked: false,
        pinHash: null,
        isEncrypted: false,
        encryptionNonce: null
      })
    });
  },

  /**
  - @author arefin
  - @description Fetches notes for the authenticated workspace
  */
  async listNotes(): Promise<RawNoteRecord[]> {
    const response = await apiRequest<{ items?: RawNoteRecord[] }>('/notes?limit=100');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Creates a new encrypted note
  */
  async createNote(payload: Record<string, unknown>): Promise<RawNoteRecord> {
    return apiRequest<RawNoteRecord>('/notes', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Updates an existing note
  */
  async updateNote(id: string, payload: Record<string, unknown>): Promise<RawNoteRecord> {
    return apiRequest<RawNoteRecord>(`/notes/${id}`, {
      method: 'PATCH',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Deletes a note permanently
  */
  async removeNote(id: string): Promise<void> {
    await apiRequest(`/notes/${id}`, { method: 'DELETE' });
  },

  /**
  - @author arefin
  - @description Generates a read-only public web link for a note
  */
  async createPublicShare(noteId: string): Promise<{ slug: string }> {
    return apiRequest<{ slug: string }>('/shared-notes', {
      method: 'POST',
      body: jsonBody({ noteId, isActive: true, expiresAt: null })
    });
  }
};
