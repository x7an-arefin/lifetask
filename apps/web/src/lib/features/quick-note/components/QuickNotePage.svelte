<script lang="ts">
  import StickyNote from '@lucide/svelte/icons/sticky-note';
  import FileText from '@lucide/svelte/icons/file-text';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Textarea } from '@shared/ui/textarea';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';

  const workspace = getWorkspaceService();
</script>

<PageHeader
  eyebrow="SCRATCHPAD & CLIPBOARD"
  title="Quick Note"
  description="A scratchpad saved to your workspace. Reload to see changes from other devices."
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
    <Textarea
      disabled={workspace.quickNoteStatus === 'Loading…'}
      value={workspace.quickNoteContent}
      oninput={(event) => workspace.scheduleQuickNoteSave(event.currentTarget.value)}
      placeholder="Jot down meeting snippets, phone numbers, or stray thoughts without breaking focus..."
      class="min-h-[26rem] resize-y text-sm leading-relaxed"
    />
  </Card.Content>
</Card.Root>
