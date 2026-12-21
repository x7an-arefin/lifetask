<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import Lock from '@lucide/svelte/icons/lock';
  import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
  import { notesApiService, type PublicNoteSnapshot } from '@features/notes/data_access/notes-api.service';
  import { RichTextPreview } from '@shared/editor';
  import { formatShortDate } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import * as Card from '@shared/ui/card';

  let loading = $state(true);
  let snapshot = $state<PublicNoteSnapshot | null>(null);
  let errorMessage = $state('');

  const slug = $derived(page.params.slug ?? '');

  /**
  - @author arefin
  - @description Loads an unlisted read-only public note snapshot by URL slug
  */
  async function loadPublicNote(): Promise<void> {
    loading = true;
    errorMessage = '';
    try {
      snapshot = await notesApiService.getPublicShare(slug);
    } catch (cause) {
      errorMessage = cause instanceof Error ? cause.message : 'Shared note not found or expired.';
      snapshot = null;
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    loadPublicNote();
  });
</script>

<div class="mx-auto min-h-screen max-w-3xl px-4 py-12 sm:px-6">
  {#if loading}
    <div class="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
      Loading shared note...
    </div>
  {:else if errorMessage || !snapshot}
    <Card.Root>
      <Card.Content class="flex flex-col items-center gap-3 py-12 text-center">
        <AlertTriangle class="size-8 text-warning" />
        <h1 class="text-lg font-semibold text-foreground">Shared Note Unavailable</h1>
        <p class="max-w-md text-sm text-muted-foreground">{errorMessage}</p>
      </Card.Content>
    </Card.Root>
  {:else}
    <Card.Root>
      <Card.Header class="border-b border-border/70 pb-6">
        <div class="mb-2 flex items-center justify-between gap-2">
          <Badge variant="secondary">
            <Lock class="size-3" />
            Read-only Unlisted Snapshot
          </Badge>
          <span class="text-xs text-muted-foreground">
            Published {formatShortDate(new Date(snapshot.publishedAt).toISOString().slice(0, 10))}
          </span>
        </div>
        <h1 class="font-reflection text-3xl text-foreground sm:text-4xl">{snapshot.title}</h1>
      </Card.Header>
      <Card.Content class="pt-6">
        <RichTextPreview content={snapshot.content} />
      </Card.Content>
    </Card.Root>
  {/if}
</div>
