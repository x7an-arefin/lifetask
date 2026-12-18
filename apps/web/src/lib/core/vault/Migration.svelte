<script lang="ts">
  import { migrateLegacy, vault } from './vault.svelte';
  let busy = $state(false);
  let scanned = $state(false);
  let status = $state('');
  async function run(apply: boolean) {
    if (busy || (apply && (!scanned || !confirm('Back up first. Encrypt supported fields now? This changes existing records and can break shared links.')))) return;
    busy = true;
    scanned = false;
    try {
      status = await migrateLegacy(apply, text => status = text);
      scanned = !apply;
    } catch {
      status += ' · Stopped. Check connection, record sizes and conflicts. Previous saves remain. Scan again to resume.';
    } finally { busy = false; }
  }
</script>
<section class="my-4 space-y-2 rounded-xl border p-4 text-sm">
  <h2 class="font-semibold">Existing records</h2>
  <p>Back up first, resolve drafts, revoke shared links and pause other clients. Only supported text is encrypted. Files, history, metadata and backups remain unchanged. Keep this page open and scan again after migration.</p>
  <button disabled={busy || !!vault.pending.length} class="rounded border px-3 py-2" onclick={() => run(false)}>Scan existing records</button>
  {#if scanned}<button class="rounded border px-3 py-2" onclick={() => run(true)}>Encrypt existing records</button>{/if}
  <p role="status">{status}</p>
</section>
