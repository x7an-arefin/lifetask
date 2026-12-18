<script lang="ts">
  import { goto } from '$app/navigation';
  import { apiFetch } from '$lib/core/config/api';
  let mode = $state<'sign-in' | 'sign-up'>('sign-in');
  let name = $state('');
  let email = $state('');
  let password = $state('');
  let loading = $state(false);
  let error = $state('');

  /**
  - @author arefin
  - @description Authenticates or registers the user through the API session endpoint
  */
  async function submit(event: SubmitEvent) {
    event.preventDefault();
    loading = true;
    error = '';
    try {
      const response = await apiFetch(`/api/auth/${mode}/email`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, ...(mode === 'sign-up' ? { name } : {}) }) });
      const body = await response.json().catch(() => null) as { message?: string; error?: { message?: string } } | null;
      if (!response.ok) throw new Error(body?.message ?? body?.error?.message ?? 'Please check your details and try again.');
      await goto('/tasks');
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to sign in right now.';
    } finally {
      loading = false;
    }
  }
</script>

<svelte:head><title>{mode === 'sign-in' ? 'Welcome back' : 'Create your account'} · LifeTask</title></svelte:head>
<section class="auth-wrap"><div class="auth-card"><div class="brand-mark">l</div><span class="eyebrow">YOUR LIFE, IN FLOW</span><h1>{mode === 'sign-in' ? 'Welcome back.' : 'A fresh start.'}</h1><p class="intro">{mode === 'sign-in' ? 'Pick up where you left off, at your own pace.' : 'Make space for what matters, one gentle step at a time.'}</p>{#if error}<div class="error">{error}</div>{/if}<form onsubmit={submit}>{#if mode === 'sign-up'}<label>Your name<input bind:value={name} autocomplete="name" required /></label>{/if}<label>Email address<input bind:value={email} type="email" autocomplete="email" required /></label><label>Password<input bind:value={password} type="password" autocomplete={mode === 'sign-in' ? 'current-password' : 'new-password'} minlength="12" required /><small>Use at least 12 characters.</small></label><button disabled={loading}>{loading ? 'One moment…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}</button></form><p class="switch">{mode === 'sign-in' ? 'New to LifeTask?' : 'Already have an account?'} <button type="button" onclick={() => { mode = mode === 'sign-in' ? 'sign-up' : 'sign-in'; error = ''; }}> {mode === 'sign-in' ? 'Create an account' : 'Sign in'}</button></p><div class="privacy">Private by design <span>·</span> Your data is yours</div></div></section>

<style>
.auth-wrap{min-height:calc(100vh - 58px);display:grid;place-items:center;padding:35px 18px}.auth-card{width:min(100%,420px);padding:34px;background:#191b24;border:1px solid #2b2d38;border-radius:16px;box-shadow:0 20px 65px #0003}.brand-mark{height:43px;width:43px;display:grid;place-items:center;border:1px solid #504b8a;background:#292744;border-radius:12px;color:#aaa4ff;font:italic 30px Georgia;margin-bottom:22px}.eyebrow{font-size:9px;letter-spacing:.16em;color:#9a96f4;font-weight:700}.auth-card h1{font-size:30px;letter-spacing:-.04em;margin:11px 0 8px}.intro{font-size:12px;color:#9698a6;margin:0 0 27px}.auth-card label{display:block;font-size:11px;color:#c4c5d0;margin-bottom:17px}.auth-card input{display:block;width:100%;height:43px;margin-top:7px;border:1px solid #383a46;border-radius:8px;background:#20222c;padding:0 12px;color:#f5f5f8;font:inherit;font-size:12px;outline:0}.auth-card input:focus{border-color:#8882f4}.auth-card label small{display:block;color:#777a89;font-size:9px;margin-top:6px}.auth-card form>button{height:44px;width:100%;border:0;border-radius:8px;background:#8580ee;color:#fff;font-size:12px;font-weight:650;margin-top:3px}.auth-card form>button:disabled{opacity:.7}.switch{text-align:center;color:#9395a3;font-size:10px;margin:21px 0}.switch button{background:transparent;border:0;color:#b3afff;font-size:10px}.privacy{text-align:center;border-top:1px solid #2b2d37;padding-top:16px;color:#777987;font-size:9px}.privacy span{margin:0 6px;color:#aaa5ff}.error{padding:10px 12px;background:#332326;color:#f0aaa3;border:1px solid #573138;border-radius:7px;font-size:10px;margin-bottom:15px}@media(max-width:500px){.auth-wrap{padding:20px 14px}.auth-card{padding:26px 20px}}
</style>
