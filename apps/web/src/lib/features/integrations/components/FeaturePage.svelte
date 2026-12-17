<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { apiRequest, jsonBody } from '@core/services/api.service';
  type Scope = 'ingest:tasks' | 'ingest:notes' | 'ingest:journal' | 'ingest:habits' | 'ingest:contacts' | 'read:vault-key';
  type Token = { id: string; name: string; tokenPrefix: string; token: string; scopes: Scope[]; expiresAt: number | null };
  const scopes: Array<{ id: Scope; label: string; detail: string }> = [{ id: 'ingest:tasks', label: 'Create tasks', detail: 'Send tasks from automations and shortcuts.' }, { id: 'ingest:notes', label: 'Create notes', detail: 'Push reference notes into your workspace.' }, { id: 'ingest:journal', label: 'Create journal entries', detail: 'Send a private reflection to your journal.' }, { id: 'ingest:habits', label: 'Log habits', detail: 'Record a habit completion.' }, { id: 'ingest:contacts', label: 'Create contacts', detail: 'Add a person from an external workflow.' }, { id: 'read:vault-key', label: 'Read public vault key', detail: 'Allow clients to encrypt before ingestion.' }];
  let name = $state('');
  let selectedScopes = $state<Scope[]>(['ingest:tasks']);
  let token = $state<Token | null>(null);
  let busy = $state(false);
  let copied = $state(false);
  let error = $state('');
  let revoked = $state(false);

  /**
  - @author arefin
  - @description Issues a scoped one-way ingest token and keeps the raw value in memory once
  */
  async function issueToken(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      token = await apiRequest<Token>('/integrations/tokens', { method: 'POST', body: jsonBody({ name: name.trim(), scopes: selectedScopes }) });
      revoked = false;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The token could not be created.';
    } finally {
      busy = false;
    }
  }

  /**
  - @author arefin
  - @description Copies the newly issued secret to the system clipboard
  */
  async function copyToken() {
    if (!token) return;
    await navigator.clipboard.writeText(token.token);
    copied = true;
  }

  /**
  - @author arefin
  - @description Revokes the just-created integration token through the API
  */
  async function revokeToken() {
    if (!token) return;
    await apiRequest(`/integrations/tokens/${token.id}/revoke`, { method: 'POST' });
    token = null;
    revoked = true;
  }
</script>

<svelte:head><title>Integrations & API · LifeTask</title></svelte:head>
<div class="integrations"><span class="eyebrow">YOUR WORKSPACE, OPEN WHEN YOU WANT</span><h1>Integrations & API</h1><p class="intro">Create scoped one-way tokens for shortcuts and automations. Your token is shown once; keep it somewhere safe.</p>{#if error}<div class="error">{error}</div>{/if}{#if token}<section class="token-result"><div class="token-icon"><AppIcon name="check" /></div><div><span class="eyebrow">TOKEN CREATED · COPY IT NOW</span><h2>{token.name}</h2><p>After you leave this page, the full token cannot be viewed again.</p></div><div class="secret"><code>{token.token}</code><button onclick={copyToken}>{copied ? 'Copied' : 'Copy token'}</button></div><div class="token-meta"><span>Prefix {token.tokenPrefix}</span><span>{token.scopes.join(' · ')}</span><button onclick={revokeToken}>Revoke token</button></div></section>{:else}<form class="token-form" onsubmit={issueToken}><label class="name-field">Token name<input bind:value={name} placeholder="e.g. Apple Shortcuts" required maxlength="120" /></label><h2>Choose permissions</h2><p>Use the smallest set of permissions your integration needs.</p><div class="scope-list">{#each scopes as scope}<label class="scope"><input type="checkbox" checked={selectedScopes.includes(scope.id)} onchange={() => selectedScopes = selectedScopes.includes(scope.id) ? selectedScopes.filter((item) => item !== scope.id) : [...selectedScopes, scope.id]} /><span><strong>{scope.label}</strong><small>{scope.detail}</small></span></label>{/each}</div><button class="issue" disabled={busy || !selectedScopes.length}>{busy ? 'Creating…' : 'Create access token'}</button></form>{/if}{#if revoked}<div class="success">Token revoked. It can no longer access your workspace.</div>{/if}<section class="api-info"><div><span class="eyebrow">NEED THE DETAILS?</span><h2>Use the LifeTask API</h2><p>Send the token over HTTPS with your integration requests. Never put it in a public repository or a browser URL.</p></div><a href="/docs" target="_blank" rel="noreferrer">Open API reference </a></section><section class="api-info"><div><span class="eyebrow">DATA PORTABILITY</span><h2>Your workspace is yours</h2><p>Download a user-scoped archive of your records and keep a local backup.</p></div><a href="/settings">Workspace export </a></section></div>

<style>
.integrations{max-width:900px;margin:auto;padding:48px clamp(20px,5vw,66px)}.eyebrow{font-size:9px;letter-spacing:.13em;color:#a29df4;font-weight:700}.integrations h1{font-size:32px;letter-spacing:-.04em;margin:10px 0 8px}.intro{font-size:11px;color:#9698a5;max-width:560px;line-height:1.6;margin:0 0 22px}.token-form,.token-result,.api-info{background:#191b24;border:1px solid #2b2d38;border-radius:12px;padding:21px;margin-bottom:12px}.name-field{display:block;font-size:10px;color:#c5c6d0}.name-field input{display:block;width:min(100%,440px);height:41px;margin-top:7px;padding:0 11px;border:1px solid #383a47;border-radius:7px;background:#22242e;color:#eee;font:inherit;font-size:11px}.token-form h2,.api-info h2,.token-result h2{font-size:14px;margin:22px 0 5px}.token-form>p,.api-info p,.token-result p{font-size:10px;color:#9294a2;margin:0 0 14px}.scope-list{display:grid;grid-template-columns:1fr 1fr;gap:7px}.scope{display:flex;align-items:flex-start;gap:10px;padding:11px;border:1px solid #30323d;border-radius:8px;background:#20222b}.scope input{accent-color:#8580ee;margin-top:2px}.scope strong,.scope small{display:block}.scope strong{font-size:10px;color:#ddd}.scope small{font-size:8px;color:#8c8e9b;margin-top:4px;line-height:1.45}.issue{height:41px;margin-top:17px;padding:0 15px;border:0;border-radius:7px;background:#8580ee;color:white;font-size:10px;font-weight:650}.issue:disabled{opacity:.6}.token-result{display:grid;grid-template-columns:42px 1fr;gap:12px}.token-icon{height:38px;width:38px;display:grid;place-items:center;background:#233a31;color:#85c6a5;border-radius:10px}.token-result h2{margin:7px 0 5px}.token-result p{margin-bottom:0}.secret{grid-column:1/-1;display:flex;gap:8px;margin-top:10px}.secret code{min-width:0;flex:1;overflow-wrap:anywhere;padding:12px;background:#11131a;border:1px solid #30323c;border-radius:7px;color:#e7dba5;font-size:9px}.secret button,.token-meta button{border:1px solid #444064;border-radius:7px;background:#292744;color:#c4c0ff;padding:0 11px;font-size:9px}.token-meta{grid-column:1/-1;display:flex;align-items:center;gap:12px;flex-wrap:wrap;color:#898b98;font-size:8px;margin-top:4px}.token-meta span:nth-child(2){flex:1}.token-meta button{height:29px;background:#302327;border-color:#51353b;color:#f0aaa3}.api-info{display:flex;align-items:center;justify-content:space-between;gap:16px}.api-info h2{margin:7px 0}.api-info p{max-width:540px;margin:0}.api-info>a{font-size:9px;color:#aaa5ff;text-decoration:none;white-space:nowrap}.error,.success{padding:11px;border-radius:8px;font-size:10px;margin-bottom:12px}.error{background:#332326;color:#f0aaa3}.success{background:#23392f;color:#9dd5b4}@media(max-width:620px){.integrations{padding:32px 16px}.integrations h1{font-size:27px}.scope-list{grid-template-columns:1fr}.api-info{align-items:flex-start;flex-direction:column}.token-result{grid-template-columns:36px 1fr}.secret{flex-direction:column}.secret button{height:36px}}
</style>
