<script lang="ts">
  import Copy from '@lucide/svelte/icons/copy';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Globe from '@lucide/svelte/icons/globe';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import ShieldAlert from '@lucide/svelte/icons/shield-alert';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { toast } from 'svelte-sonner';
  import { vault } from '@core/vault/vault.svelte';
  import DetailSheet from '@shared/components/DetailSheet.svelte';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { getNotesService } from '../data_access/notes.service.svelte';

  const service = getNotesService();

  const note = $derived(service.shareNote);
  const activeShare = $derived(note ? service.activeShareByNoteId[note.id] ?? null : null);
  const shareUrl = $derived(
    activeShare && typeof window !== 'undefined'
      ? `${window.location.origin}/public-notes/${activeShare.slug}`
      : activeShare
        ? `/public-notes/${activeShare.slug}`
        : ''
  );

  /**
  - @author arefin
  - @description Copies the generated public note URL to clipboard
  */
  async function copyShareUrl(): Promise<void> {
    if (!shareUrl) return;
    await navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
    toast.success('Public link copied to clipboard');
  }
</script>

<DetailSheet
  bind:open={service.shareSheetOpen}
  title="Share Public Link"
  description={note ? `Unlisted read-only web view for "${note.title}"` : 'Publish read-only snapshot'}
>
  {#snippet headerBadge()}
    {#if activeShare}
      <Badge variant="success">Live</Badge>
    {/if}
  {/snippet}

  {#if vault.record}
    <div class="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-xs text-warning">
      <ShieldAlert class="mt-0.5 size-4 shrink-0" />
      <div class="space-y-1">
        <p class="font-semibold">Public sharing disabled for Vault workspaces</p>
        <p class="text-muted-foreground">
          Client-side end-to-end encryption prevents servers from reading note text. Copy a deep link or export locally instead.
        </p>
      </div>
    </div>
  {:else if note}
    <div class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
      <div class="flex items-center gap-2 text-xs text-muted-foreground">
        <Globe class="size-4 text-primary" />
        <span>Creates an unlisted read-only web snapshot at `/public-notes/{'{slug}'}` without granting workspace access.</span>
      </div>

      {#if activeShare}
        <div class="space-y-2">
          <div class="flex items-center gap-2">
            <Input value={shareUrl} readonly class="font-mono text-xs" />
            <Button type="button" variant="outline" size="sm" onclick={copyShareUrl}>
              <Copy class="size-3.5" />
              Copy
            </Button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <a
              href={`/public-notes/${activeShare.slug}`}
              target="_blank"
              rel="noreferrer"
              class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-accent"
            >
              <ExternalLink class="size-3.5" />
              Open Public Page
            </a>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={service.shareBusy}
              onclick={() => service.revokePublicShare(note.id)}
            >
              <Trash2 class="size-3.5" />
              Revoke Link
            </Button>
          </div>
        </div>
      {/if}
    </div>
  {/if}

  {#snippet footer()}
    <Button type="button" variant="outline" class="min-h-10" onclick={() => (service.shareSheetOpen = false)}>
      Close
    </Button>
    {#if note && !vault.record}
      <Button
        type="button"
        class="min-h-10"
        disabled={service.shareBusy}
        onclick={() => service.sharePublic(note.id)}
      >
        {#if service.shareBusy}
          <LoaderCircle class="size-4 animate-spin" />
        {:else}
          <Globe class="size-4" />
        {/if}
        {activeShare ? 'Republish & Copy Link' : 'Publish & Copy Link'}
      </Button>
    {/if}
  {/snippet}
</DetailSheet>
