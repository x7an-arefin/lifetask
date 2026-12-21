<script lang="ts">
  import { goto } from '$app/navigation';
  import Eye from '@lucide/svelte/icons/eye';
  import EyeOff from '@lucide/svelte/icons/eye-off';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import { apiFetch } from '$lib/core/config/api';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';

  let mode = $state<'sign-in' | 'sign-up'>('sign-in');
  let name = $state('');
  let email = $state('');
  let password = $state('');
  let showPassword = $state(false);
  let loading = $state(false);
  let error = $state('');

  /**
  - @author arefin
  - @description Authenticates or registers the user through the API session endpoint
  */
  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    loading = true;
    error = '';
    try {
      const response = await apiFetch(`/api/auth/${mode}/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password, ...(mode === 'sign-up' ? { name } : {}) })
      });
      const body = (await response.json().catch(() => null)) as {
        message?: string;
        error?: { message?: string };
      } | null;
      if (!response.ok) {
        throw new Error(body?.message ?? body?.error?.message ?? 'Please check your details and try again.');
      }
      await goto('/tasks');
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to sign in right now.';
    } finally {
      loading = false;
    }
  }
</script>

<svelte:head>
  <title>{mode === 'sign-in' ? 'Welcome back' : 'Create your account'} · LifeTask</title>
</svelte:head>

<section class="grid min-h-screen place-items-center bg-background px-4 py-10 text-foreground">
  <Card.Root class="w-full max-w-md border-border bg-card shadow-2xl">
    <Card.Header class="space-y-2 pb-4">
      <div class="flex size-11 items-center justify-center rounded-xl border border-primary/40 bg-primary/15 font-serif text-2xl font-bold italic text-primary">
        L
      </div>
      <p class="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">YOUR LIFE, IN FLOW</p>
      <Card.Title class="text-3xl tracking-tight">
        {mode === 'sign-in' ? 'Welcome back.' : 'A fresh start.'}
      </Card.Title>
      <Card.Description class="text-xs">
        {mode === 'sign-in'
          ? 'Pick up where you left off, at your own pace.'
          : 'Make space for what matters, one gentle step at a time.'}
      </Card.Description>
    </Card.Header>

    <Card.Content class="space-y-5">
      {#if error}
        <div role="alert" class="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      {/if}

      <form onsubmit={submit} class="flex flex-col gap-4">
        {#if mode === 'sign-up'}
          <div class="flex flex-col gap-1.5">
            <Label for="auth-name">Your name</Label>
            <Input id="auth-name" bind:value={name} autocomplete="name" required placeholder="Alex Morgan" />
          </div>
        {/if}

        <div class="flex flex-col gap-1.5">
          <Label for="auth-email">Email address</Label>
          <Input
            id="auth-email"
            bind:value={email}
            type="email"
            autocomplete="email"
            required
            placeholder="you@example.com"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <Label for="auth-password">Password</Label>
          <Input
            id="auth-password"
            bind:value={password}
            type={showPassword ? 'text' : 'password'}
            autocomplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            minlength={12}
            required
            placeholder="At least 12 characters"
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
          <p class="text-[11px] text-muted-foreground">Use at least 12 characters.</p>
        </div>

        <Button type="submit" disabled={loading} class="mt-1 h-11 w-full">
          {loading ? 'One moment...' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
        </Button>
      </form>

      <p class="text-center text-xs text-muted-foreground">
        {mode === 'sign-in' ? 'New to LifeTask?' : 'Already have an account?'}
        <button
          type="button"
          onclick={() => {
            mode = mode === 'sign-in' ? 'sign-up' : 'sign-in';
            error = '';
          }}
          class="ml-1 font-medium text-primary hover:underline"
        >
          {mode === 'sign-in' ? 'Create an account' : 'Sign in'}
        </button>
      </p>

      <div class="flex items-center justify-center gap-2 border-t border-border pt-4 text-[11px] text-muted-foreground">
        <ShieldCheck class="size-3.5 text-primary" />
        <span>Private by design · Your data is yours</span>
      </div>
    </Card.Content>
  </Card.Root>
</section>
