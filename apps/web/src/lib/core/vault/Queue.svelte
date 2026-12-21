<script lang="ts">
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Sheet from '@shared/ui/sheet';
  import { discard, replay, review, vault, type Pending } from './vault.svelte';

  let selected = $state<Pending>();
  let pair = $state<Awaited<ReturnType<typeof review>>>();
  let message = $state('');
  let busy = $state(false);
  let discardOpen = $state(false);

  /**
  - @author arefin
  - @description Decrypts and loads server vs local draft state for the selected queued mutation
  */
  async function inspect(item: Pending): Promise<void> {
    selected = item;
    pair = undefined;
    message = '';
    busy = true;
    try {
      pair = await review(item);
    } catch {
      message = 'Reconnect to review this draft.';
    } finally {
      busy = false;
    }
  }

  /**
  - @author arefin
  - @description Replays the reviewed local mutation onto the backend API and reloads state
  */
  async function apply(): Promise<void> {
    if (!selected || !pair || busy) return;
    busy = true;
    try {
      await replay(selected, pair.current?.updatedAt);
      location.reload();
    } catch {
      message = 'Could not sync. Check the latest record before trying again.';
      pair = undefined;
    } finally {
      busy = false;
    }
  }

  /**
  - @author arefin
  - @description Permanently discards the reviewed local encrypted draft from browser storage
  */
  function confirmDiscard(): void {
    if (!selected) return;
    discard(selected.id);
    selected = undefined;
    pair = undefined;
    discardOpen = false;
    vault.review = false;
  }
</script>

{#if vault.pending.length}
  <Button
    class="fixed right-5 bottom-20 z-[80] rounded-full shadow-lg lg:bottom-5"
    onclick={() => (vault.review = true)}
  >
    Pending changes ({vault.pending.length})
  </Button>

  <Sheet.Root bind:open={vault.review}>
    <Sheet.Content>
      <Sheet.Header>
        <Sheet.Title>Review saved changes</Sheet.Title>
        <Sheet.Description>
          Drafts are encrypted on this browser. Review before sending. Applying a draft reloads the workspace.
        </Sheet.Description>
      </Sheet.Header>

      <div class="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        <div class="flex flex-wrap gap-2">
          {#each vault.pending as item (item.id)}
            <Button
              variant={selected?.id === item.id ? 'default' : 'outline'}
              size="sm"
              disabled={busy}
              onclick={() => inspect(item)}
            >
              <Badge variant="secondary" class="mr-1 text-[10px]">{item.method}</Badge>
              {item.path.split('/')[1]} · {new Date(Number(item.id.split(':').at(-2))).toLocaleString()}
            </Button>
          {/each}
        </div>

        {#if selected}
          {#if selected.uncertain}
            <p class="rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-xs text-warning">
              Delivery was interrupted. Check for an existing copy before sending again.
            </p>
          {/if}

          {#if pair}
            {#if pair.current}
              <div class="space-y-1">
                <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {pair.current.updatedAt !== selected.base
                    ? 'Possible conflict — current server record'
                    : 'Current server record'}
                </h3>
                <pre class="max-h-56 overflow-auto rounded-lg border border-border bg-muted/50 p-3 font-mono text-xs">{JSON.stringify(pair.current, null, 2)}</pre>
              </div>
            {/if}

            <div class="space-y-1">
              <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Local change</h3>
              <pre class="max-h-56 overflow-auto rounded-lg border border-border bg-muted/50 p-3 font-mono text-xs">{JSON.stringify(pair.draft, null, 2)}</pre>
            </div>
          {/if}
        {/if}

        {#if message}
          <p role="alert" class="text-xs text-destructive">{message}</p>
        {/if}
      </div>

      <Sheet.Footer class="justify-between">
        <div class="flex flex-wrap gap-2">
          {#if selected && pair}
            <Button disabled={busy} onclick={apply}>
              {selected.method === 'DELETE' ? 'Confirm deletion' : 'Apply local change'}
            </Button>
          {/if}
          {#if selected}
            <Button variant="outline" disabled={busy} onclick={() => (discardOpen = true)}>
              Discard local change
            </Button>
          {/if}
        </div>
        <Button variant="ghost" onclick={() => (vault.review = false)}>Close</Button>
      </Sheet.Footer>
    </Sheet.Content>
  </Sheet.Root>

  <AlertDialog.Root bind:open={discardOpen}>
    <AlertDialog.Content>
      <AlertDialog.Title>Discard local change?</AlertDialog.Title>
      <AlertDialog.Description>
        This removes the queued offline edit from local encrypted storage permanently.
      </AlertDialog.Description>
      <div class="mt-5 flex justify-end gap-2">
        <AlertDialog.Cancel>Keep Draft</AlertDialog.Cancel>
        <AlertDialog.Action onclick={confirmDiscard}>Discard</AlertDialog.Action>
      </div>
    </AlertDialog.Content>
  </AlertDialog.Root>
{/if}
