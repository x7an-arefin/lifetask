<script lang="ts">
  import BookOpen from '@lucide/svelte/icons/book-open';
  import FileText from '@lucide/svelte/icons/file-text';
  import StickyNote from '@lucide/svelte/icons/sticky-note';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import { RichTextEditor } from '@shared/editor';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';

  const workspace = getWorkspaceService();
</script>

<PageHeader
  eyebrow="SCRATCHPAD & CLIPBOARD"
  title="Quick Note"
  description="A persistent Markdown scratchpad saved across your workspace. Promote any thought straight to Notes or Journal."
>
  {#snippet actions()}
    <Badge variant="secondary">{workspace.quickNoteStatus}</Badge>
    {#if workspace.quickNoteStatus === 'Save failed'}
      <Button onclick={() => workspace.persistQuickNote()}>Retry save</Button>
    {/if}
    <Button
      variant="outline"
      disabled={workspace.quickNoteSaving}
      onclick={() => workspace.promoteQuickNote('note')}
    >
      <FileText class="size-4" />
      Promote to Note
    </Button>
    <Button
      variant="outline"
      disabled={workspace.quickNoteSaving}
      onclick={() => workspace.promoteQuickNote('journal')}
    >
      <BookOpen class="size-4" />
      Promote to Journal
    </Button>
  {/snippet}
</PageHeader>

<Card.Root>
  <Card.Header class="border-b border-border/70 pb-4">
    <Card.Title class="flex items-center gap-2 text-sm">
      <StickyNote class="size-4 text-primary" />
      Workspace Scratchpad
    </Card.Title>
  </Card.Header>
  <Card.Content class="pt-5">
    <RichTextEditor
      id="quick-note-editor"
      variant="full"
      ariaLabel="Quick Note scratchpad"
      value={workspace.quickNoteContent}
      placeholder="Jot down meeting snippets, Markdown checklists, or stray thoughts without breaking focus..."
      minHeightClass="min-h-[24rem]"
      onChange={(md) => workspace.scheduleQuickNoteSave(md)}
    />
  </Card.Content>
</Card.Root>
