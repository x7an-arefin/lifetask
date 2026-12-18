import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { notesApiService } from './notes-api.service';
import { notesTransformService } from './notes-transform.service';
import { noteFormSchema, type NotebookItem, type NoteItem } from './notes.model';

export class NotesService {
  items = $state<NoteItem[]>([]);
  notebooks = $state<NotebookItem[]>([]);
  selectedNotebookId = $state('');
  selectedNoteId = $state<string | null>(null);
  searchQuery = $state('');
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formNotebookId = $state('');
  formTitle = $state('');
  formContent = $state('');
  formTagsText = $state('');
  formIsPinned = $state(false);
  formIsTemplate = $state(false);
  editingNotebook = $state<string | null>(null);
  newNotebookName = $state('');

  filteredNotes = $derived.by(() => {
    const q = this.searchQuery.trim().toLowerCase();
    return [...this.items]
      .filter((note) => {
        if (this.selectedNotebookId && note.notebookId !== this.selectedNotebookId) return false;
        if (q && !note.title.toLowerCase().includes(q) && !note.content.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt - a.updatedAt);
  });

  activeNote = $derived(
    this.filteredNotes.find((item) => item.id === this.selectedNoteId) ?? this.filteredNotes[0] ?? null
  );

  /**
  - @author arefin
  - @description Loads notebooks and encrypted notes from the backend API
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const [notebooks, rawNotes] = await Promise.all([
        notesApiService.listNotebooks(),
        notesApiService.listNotes()
      ]);
      this.notebooks = notebooks;
      this.items = rawNotes.map((row) => notesTransformService.fromApi(row));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load notes');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Creates a new notebook folder
  */
  async removeNotebook(id: string): Promise<void> {
    try {
      const matches = await notesApiService.hasNotes(id);
      if (matches) return void toast.error('Move notes out of this notebook first');
      await notesApiService.removeNotebook(id);
      this.notebooks = this.notebooks.filter(nb => nb.id !== id);
    } catch {
      toast.error('Unable to remove notebook');
    }
  }

  async createNotebook(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = this.newNotebookName.trim();
    if (!name) return;
    try {
      if (this.editingNotebook) {
        const updated = await notesApiService.renameNotebook(this.editingNotebook, name);
        this.notebooks = this.notebooks.map(nb => nb.id === updated.id ? updated : nb);
        this.editingNotebook = null;
        this.newNotebookName = '';
        return;
      }
      const created = await notesApiService.createNotebook(name);
      this.notebooks = [...this.notebooks, created];
      this.newNotebookName = '';
      toast.success('Notebook created');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to create notebook');
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new Note
  */
  openCreate(): void {
    this.editingId = null;
    this.formNotebookId = this.selectedNotebookId;
    this.formTitle = '';
    this.formContent = '';
    this.formTagsText = '';
    this.formIsPinned = false;
    this.formIsTemplate = false;
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated with an existing Note
  */
  openEdit(note: NoteItem): void {
    this.editingId = note.id;
    this.formNotebookId = note.notebookId ?? '';
    this.formTitle = note.title;
    this.formContent = note.content;
    this.formTagsText = note.tags.join(', ');
    this.formIsPinned = note.isPinned;
    this.formIsTemplate = note.isTemplate;
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and saves the Note form sheet
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = noteFormSchema.safeParse({
      notebookId: this.formNotebookId || null,
      title: this.formTitle,
      content: this.formContent,
      tagsText: this.formTagsText,
      isPinned: this.formIsPinned,
      isTemplate: this.formIsTemplate
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid note fields');
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.editingId) {
        const updated = await notesApiService.updateNote(
          this.editingId,
          notesTransformService.toUpdatePayload(parsed.data)
        );
        const mapped = notesTransformService.fromApi(updated);
        this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
        toast.success('Note updated');
      } else {
        const created = await notesApiService.createNote(
          notesTransformService.toCreatePayload(parsed.data)
        );
        const mapped = notesTransformService.fromApi(created);
        this.items = [mapped, ...this.items];
        this.selectedNoteId = mapped.id;
        toast.success('Note created');
      }
      this.sheetOpen = false;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save note');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Toggles the pinned status of a note
  */
  async togglePin(note: NoteItem): Promise<void> {
    try {
      const updated = await notesApiService.updateNote(note.id, { isPinned: !note.isPinned });
      const mapped = notesTransformService.fromApi(updated);
      this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to toggle pin');
    }
  }

  /**
  - @author arefin
  - @description Toggles a Markdown checklist line (- [ ] or - [x]) inside a note and persists it
  */
  async toggleChecklistLine(note: NoteItem, lineIndex: number): Promise<void> {
    const lines = note.content.split('\n');
    const target = lines[lineIndex];
    if (target === undefined) return;
    if (/^\s*-\s+\[\s\]/.test(target)) {
      lines[lineIndex] = target.replace(/-\s+\[\s\]/, '- [x]');
    } else if (/^\s*-\s+\[[xX]\]/.test(target)) {
      lines[lineIndex] = target.replace(/-\s+\[[xX]\]/, '- [ ]');
    } else {
      return;
    }
    const nextContent = lines.join('\n');
    try {
      const updated = await notesApiService.updateNote(note.id, { content: nextContent });
      const mapped = notesTransformService.fromApi(updated);
      this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to update checklist');
    }
  }

  /**
  - @author arefin
  - @description Copies an internal deep link for referencing the note from tasks or journal entries
  */
  async copyDeepLink(noteId: string): Promise<void> {
    const link = `lifetask://notes/${noteId}`;
    await navigator.clipboard?.writeText(link).catch(() => undefined);
    toast.success('Deep link copied to clipboard');
  }

  /**
  - @author arefin
  - @description Generates and copies a read-only public web link for a note
  */
  async sharePublic(noteId: string): Promise<void> {
    try {
      const result = await notesApiService.createPublicShare(noteId);
      const shareUrl = `${window.location.origin}/public-notes/${result.slug}`;
      await navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
      toast.success('Public read-only link copied to clipboard');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to share note');
    }
  }

  /**
  - @author arefin
  - @description Deletes a note permanently
  */
  async deleteNote(noteId: string): Promise<void> {
    try {
      await notesApiService.removeNote(noteId);
      this.items = this.items.filter((item) => item.id !== noteId);
      if (this.selectedNoteId === noteId) this.selectedNoteId = null;
      toast.success('Note deleted');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete note');
    }
  }
}

export const [getNotesService, setNotesService] = createContext<NotesService>();
