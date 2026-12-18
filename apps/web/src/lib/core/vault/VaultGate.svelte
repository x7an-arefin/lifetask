<script lang="ts">
  import { apiFetch } from '../config/api';
  import { vault, configure, enter } from './vault.svelte';
  import { recoveryCode } from './crypto';
  let recovering = $state(false);
  let password = $state('');
  let confirm = $state('');
  let oldCode = $state('');
  let nextCode = $state('');
  let saved = $state(false);
  let busy = $state(false);
  let message = $state('');
  const setting = $derived(!vault.record || recovering);
  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    message = '';
    if (setting && (password.length < 14 || password !== confirm)) {
      message = 'Use at least 14 characters and match both passphrases.';
      return;
    }
    if (setting && !nextCode) {
      nextCode = recoveryCode();
      return;
    }
    busy = true;
    try {
      if (setting && saved) await configure(password, nextCode, oldCode);
      else if (!setting) await enter(password);
    } catch {
      message = 'Unable to open vault. Check your credentials, connection and recovery key.';
    } finally {
      busy = false;
    }
  }
  async function logout() {
    const response = await apiFetch('/api/auth/sign-out', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}'
    });
    if (response.ok) location.replace('/signin');
    else message = 'Sign out failed';
  }
</script>

<main class="grid min-h-screen place-items-center bg-background p-5 text-foreground">
  <form onsubmit={submit} class="flex w-full max-w-md flex-col gap-4 rounded-2xl border bg-card p-6 shadow-lg">
    <p class="text-xs font-semibold uppercase tracking-widest text-primary">LifeTask · Privacy</p>
    <h1 class="text-2xl font-semibold">
      {recovering ? 'Recover vault' : setting ? 'Set up vault' : 'Unlock vault'}
    </h1>
    {#if setting}
      <p class="text-sm text-muted-foreground">
        Encrypt supported text fields saved by this browser. Existing records, dates, scores, files and metadata
        are not automatically encrypted. Server search and public sharing are disabled here. MCP and other clients
        cannot read protected text and can still write plaintext.
      </p>
      {#if recovering}<label>
          Recovery key<input type="password" required bind:value={oldCode} autocomplete="off" />
        </label>{/if}
    {/if}
    <label>
      Vault passphrase<input
        type="password"
        required
        bind:value={password}
        autocomplete={setting ? 'new-password' : 'current-password'}
      />
    </label>
    {#if setting}
      <label>
        Confirm passphrase<input type="password" required bind:value={confirm} autocomplete="new-password" />
      </label>
      {#if nextCode}
        <p class="text-sm">
          Keep this recovery key somewhere safe and separate. Losing both credentials means losing access. A new
          key replaces any previous recovery key.
        </p>
        <code class="break-all rounded bg-muted p-3">{nextCode}</code>
        <label><input type="checkbox" required bind:checked={saved} /> I saved the recovery key</label>
      {/if}
    {/if}
    {#if message}<p role="alert" class="text-sm text-destructive">{message}</p>{/if}
    <button disabled={busy} class="rounded-lg bg-primary p-3 text-primary-foreground">
      {busy
        ? 'Working…'
        : !setting
          ? 'Unlock'
          : !nextCode
            ? 'Generate recovery key'
            : recovering
              ? 'Reset passphrase'
              : 'Enable vault'}
    </button>
    {#if vault.record}
      <button
        disabled={busy}
        type="button"
        onclick={() => {
          recovering = !recovering;
          password = confirm = oldCode = nextCode = message = '';
          saved = false;
        }}
      >
        {recovering ? 'Back to unlock' : 'Use recovery key'}
      </button>
    {:else}<button disabled={busy} type="button" onclick={() => (vault.setup = false)}>Cancel</button>{/if}
    <button type="button" disabled={busy} onclick={logout}>Sign out</button>
  </form>
</main>

<style>
  label,
  button {
    font-size: 0.875rem;
  }
  input[type='password'] {
    display: block;
    width: 100%;
    padding: 0.6rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    margin-top: 0.3rem;
  }
</style>
