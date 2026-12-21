<script lang="ts">
  import Eye from '@lucide/svelte/icons/eye';
  import EyeOff from '@lucide/svelte/icons/eye-off';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import { apiFetch } from '../config/api';
  import { recoveryCode } from './crypto';
  import { configure, enter, vault } from './vault.svelte';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { Checkbox } from '@shared/ui/checkbox';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';

  let recovering = $state(false);
  let password = $state('');
  let confirm = $state('');
  let oldCode = $state('');
  let nextCode = $state('');
  let saved = $state(false);
  let busy = $state(false);
  let message = $state('');
  let showPassword = $state(false);

  const setting = $derived(!vault.record || recovering);

  /**
  - @author arefin
  - @description Submits vault setup, passphrase unlock, or recovery-key reset request
  */
  async function submit(event: SubmitEvent): Promise<void> {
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

  /**
  - @author arefin
  - @description Signs out of the session cleanly and redirects to sign-in
  */
  async function logout(): Promise<void> {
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
  <Card.Root class="w-full max-w-md shadow-xl">
    <Card.Header class="space-y-1.5">
      <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
        <ShieldCheck class="size-4" />
        <span>LifeTask · Privacy</span>
      </div>
      <Card.Title class="text-2xl">
        {recovering ? 'Recover vault' : setting ? 'Set up vault' : 'Unlock vault'}
      </Card.Title>
      {#if setting}
        <Card.Description class="leading-relaxed">
          Encrypt supported text fields saved by this browser. Existing records, dates, scores, files and
          metadata are not automatically encrypted. Server search and public sharing are disabled here.
        </Card.Description>
      {/if}
    </Card.Header>

    <Card.Content>
      <form onsubmit={submit} class="flex flex-col gap-4">
        {#if setting && recovering}
          <div class="flex flex-col gap-2">
            <Label for="vault-old-code">Recovery key</Label>
            <Input
              id="vault-old-code"
              type="password"
              required
              bind:value={oldCode}
              autocomplete="off"
              placeholder="Paste previous recovery key"
            />
          </div>
        {/if}

        <div class="flex flex-col gap-2">
          <Label for="vault-passphrase">Vault passphrase</Label>
          <Input
            id="vault-passphrase"
            type={showPassword ? 'text' : 'password'}
            required
            bind:value={password}
            autocomplete={setting ? 'new-password' : 'current-password'}
            placeholder="Minimum 14 characters"
          >
            {#snippet trailing()}
              <button
                type="button"
                onclick={() => (showPassword = !showPassword)}
                class="pointer-events-auto text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? 'Hide secret' : 'Reveal secret'}
              >
                {#if showPassword}
                  <EyeOff class="size-4" />
                {:else}
                  <Eye class="size-4" />
                {/if}
              </button>
            {/snippet}
          </Input>
        </div>

        {#if setting}
          <div class="flex flex-col gap-2">
            <Label for="vault-confirm">Confirm passphrase</Label>
            <Input
              id="vault-confirm"
              type={showPassword ? 'text' : 'password'}
              required
              bind:value={confirm}
              autocomplete="new-password"
              placeholder="Re-enter passphrase"
            />
          </div>

          {#if nextCode}
            <div class="space-y-3 rounded-xl border border-warning/40 bg-warning/5 p-3.5 text-sm">
              <p class="text-xs leading-relaxed text-muted-foreground">
                Keep this recovery key somewhere safe and separate. Losing both credentials means losing
                access. A new key replaces any previous recovery key.
              </p>
              <code class="block break-all rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground">
                {nextCode}
              </code>
              <label class="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                <Checkbox bind:checked={saved} required />
                <span>I saved the recovery key</span>
              </label>
            </div>
          {/if}
        {/if}

        {#if message}
          <p role="alert" class="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {message}
          </p>
        {/if}

        <Button type="submit" disabled={busy} class="w-full">
          {busy
            ? 'Working...'
            : !setting
              ? 'Unlock'
              : !nextCode
                ? 'Generate recovery key'
                : recovering
                  ? 'Reset passphrase'
                  : 'Enable vault'}
        </Button>

        <div class="flex items-center justify-between pt-1">
          {#if vault.record}
            <Button
              disabled={busy}
              variant="ghost"
              size="sm"
              type="button"
              onclick={() => {
                recovering = !recovering;
                password = confirm = oldCode = nextCode = message = '';
                saved = false;
              }}
            >
              {recovering ? 'Back to unlock' : 'Use recovery key'}
            </Button>
          {:else}
            <Button disabled={busy} variant="ghost" size="sm" type="button" onclick={() => (vault.setup = false)}>
              Cancel
            </Button>
          {/if}
          <Button type="button" variant="ghost" size="sm" disabled={busy} onclick={logout}>Sign out</Button>
        </div>
      </form>
    </Card.Content>
  </Card.Root>
</main>
