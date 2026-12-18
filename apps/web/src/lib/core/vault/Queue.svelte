<script lang="ts">
  import { vault, review, replay, discard, type Pending } from './vault.svelte';
  let selected = $state<Pending>();
  let pair = $state<Awaited<ReturnType<typeof review>>>();
  let message = $state('');
  let busy = $state(false);
  async function inspect(item: Pending) {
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
  async function apply() {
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
</script>

{#if vault.pending.length}
  <button
    class="fixed bottom-5 right-5 z-[80] rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground shadow-lg"
    onclick={() => (vault.review = true)}
  >
    Pending changes ({vault.pending.length})
  </button>
  {#if vault.review}
    <div class="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-label="Sync review"
        class="max-h-[85vh] w-full max-w-xl space-y-4 overflow-auto rounded-xl border bg-card p-6 text-sm text-foreground"
      >
        <h2 class="text-xl font-semibold">Review saved changes</h2>
        <p>Drafts are encrypted on this browser. Review before sending. Applying a draft reloads the workspace.</p>
        {#each vault.pending as item (item.id)}
          <button class="block rounded border p-2" disabled={busy} onclick={() => inspect(item)}>
            {item.method}
            {item.path.split('/')[1]} · {new Date(Number(item.id.split(':').at(-2))).toLocaleString()}
          </button>
        {/each}
        {#if selected}
          {#if selected.uncertain}<p>
              Delivery was interrupted. Check for an existing copy before sending again.
            </p>{/if}
          {#if pair}
            {#if pair.current}
              <h3>
                {pair.current.updatedAt !== selected.base
                  ? 'Possible conflict — current record'
                  : 'Current record'}
              </h3>
              <pre>{JSON.stringify(pair.current, null, 2)}</pre>
            {/if}
            <h3>Local change</h3>
            <pre>{JSON.stringify(pair.draft, null, 2)}</pre>
            <button disabled={busy} onclick={apply}>
              {selected.method === 'DELETE' ? 'Confirm deletion' : 'Apply local change'}
            </button>
          {/if}
          <button
            disabled={busy}
            onclick={() => {
              if (selected && confirm('Discard this local change?')) {
                discard(selected.id);
                selected = undefined;
                pair = undefined;
                vault.review = false;
              }
            }}
          >
            Discard local change
          </button>
        {/if}
        {#if message}<p role="alert">{message}</p>{/if}
        <button onclick={() => (vault.review = false)}>Close</button>
      </div>
    </div>
  {/if}
{/if}

<style>
  pre {
    max-height: 12rem;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  [role='dialog'] button {
    margin-right: 1rem;
    color: var(--primary);
  }
</style>
