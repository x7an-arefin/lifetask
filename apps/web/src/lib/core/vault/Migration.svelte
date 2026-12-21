<script lang="ts">
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Button } from '@shared/ui/button';
  import { migrateLegacy, vault } from './vault.svelte';

  let busy = $state(false);
  let scanned = $state(false);
  let status = $state('');
  let confirmEncryptOpen = $state(false);

  /**
  - @author arefin
  - @description Scans or encrypts legacy plaintext records using the active vault encryption key
  */
  async function run(apply: boolean): Promise<void> {
    if (busy || (apply && !scanned)) return;
    busy = true;
    scanned = false;
    try {
      status = await migrateLegacy(apply, (text) => (status = text));
      scanned = !apply;
    } catch {
      status += ' · Stopped. Check connection, record sizes and conflicts. Previous saves remain. Scan again to resume.';
    } finally {
      busy = false;
    }
  }
</script>

<section class="my-4 space-y-3 rounded-xl border border-border bg-card p-4 text-sm">
  <h2 class="font-semibold text-foreground">Existing records</h2>
  <p class="text-xs leading-relaxed text-muted-foreground">
    Back up first, resolve drafts, revoke shared links and pause other clients. Only supported text is
    encrypted. Files, history, metadata and backups remain unchanged. Keep this page open and scan again
    after migration.
  </p>
  <div class="flex flex-wrap items-center gap-2">
    <Button
      variant="outline"
      size="sm"
      disabled={busy || !!vault.pending.length}
      onclick={() => run(false)}
    >
      Scan existing records
    </Button>
    {#if scanned}
      <Button size="sm" onclick={() => (confirmEncryptOpen = true)}>Encrypt existing records</Button>
    {/if}
  </div>
  {#if status}
    <p role="status" class="text-xs font-medium text-muted-foreground">{status}</p>
  {/if}
</section>

<AlertDialog.Root bind:open={confirmEncryptOpen}>
  <AlertDialog.Content>
    <AlertDialog.Title>Encrypt existing plaintext records?</AlertDialog.Title>
    <AlertDialog.Description>
      Back up first. This seals supported text fields in-place using your Vault key and disables server-side search and public shared links on those records.
    </AlertDialog.Description>
    <div class="mt-5 flex justify-end gap-2">
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action
        onclick={() => {
          confirmEncryptOpen = false;
          run(true);
        }}
      >
        Encrypt Records
      </AlertDialog.Action>
    </div>
  </AlertDialog.Content>
</AlertDialog.Root>
