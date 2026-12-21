import { apiRequest, jsonBody } from '@core/services/api.service';
import type { NotebookItem, RawNoteRecord } from './notes.model';

export interface PublicNoteSnapshot {
  id: string;
  noteId: string;
  shareSlug: string;
  title: string;
  content: string;
  isActive: boolean;
  publishedAt: number;
  updatedAt: number;
}

export const notesApiService = {
  /**
  - @author arefin
  - @description Checks whether a notebook currently contains any notes
  */
  async hasNotes(id: string): Promise<boolean> {
    const result = await apiRequest<{ items: unknown[] }>(`/notes/search?notebookId=${id}&limit=1`);
    return result.items.length > 0;
  },

  /**
  - @author arefin
  - @description Updates the name and accent color of a notebook folder
  */
  async renameNotebook(id: string, name: string, color?: string): Promise<NotebookItem> {
    return apiRequest(`/notebooks/${id}`, {
      method: 'PATCH',
      body: jsonBody({ name, ...(color ? { color } : {}) })
    });
  },

  /**
  - @author arefin
  - @description Deletes an empty notebook folder
  */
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
  - @description Publishes an unlisted read-only web snapshot of a note and returns its share slug
  */
  async createPublicShare(
    noteId: string,
    title: string,
    content: string
  ): Promise<{ id: string; slug: string }> {
    const result = await apiRequest<{ id: string; shareSlug: string }>('/shared-notes/publish', {
      method: 'POST',
      body: jsonBody({ noteId, title, content, expiresAt: null })
    });
    return { id: result.id, slug: result.shareSlug };
  },

  /**
  - @author arefin
  - @description Revokes an active public note share link by share record ID
  */
  async revokePublicShare(shareId: string): Promise<void> {
    await apiRequest(`/shared-notes/${shareId}/revoke`, { method: 'POST', body: jsonBody({}) });
  },

  /**
  - @author arefin
  - @description Fetches a public read-only shared note snapshot by its unlisted slug
  */
  async getPublicShare(slug: string): Promise<PublicNoteSnapshot> {
    return apiRequest<PublicNoteSnapshot>(`/shared-notes/${encodeURIComponent(slug)}`);
  },

  /**
  - @author arefin
  - @description Creates a new editable note pre-filled from a saved note template
  */
  async createFromTemplate(
    templateId: string,
    notebookId?: string | null,
    title?: string
  ): Promise<RawNoteRecord> {
    return apiRequest<RawNoteRecord>('/shared-notes/from-template', {
      method: 'POST',
      body: jsonBody({
        templateId,
        ...(notebookId ? { notebookId } : {}),
        ...(title ? { title } : {})
      })
    });
  }
};
