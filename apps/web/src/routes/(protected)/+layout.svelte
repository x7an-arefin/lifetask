<script lang="ts">
  import { onMount } from 'svelte';
  import AppShell from '@core/layouts/AppShell.svelte';
  import VaultGate from '@core/vault/VaultGate.svelte';
  import Queue from '@core/vault/Queue.svelte';
  import { vault, init, lock, clear } from '@core/vault/vault.svelte';
  let { children, data } = $props();
  onMount(() => {
    init(data.owner, data.record);
    let last = Date.now();
    const activity = () => {
      last = Date.now();
    };
    const expire = () => {
      if (vault.record && !vault.locked && Date.now() - last >= 900000) lock();
    };
    const timer = setInterval(expire, 10000);
    window.addEventListener('pointerdown', activity);
    window.addEventListener('keydown', activity);
    document.addEventListener('visibilitychange', expire);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('keydown', activity);
      document.removeEventListener('visibilitychange', expire);
      clear();
    };
  });
</script>

{#if vault.owner === data.owner}
  {#if vault.locked || vault.setup}
    <VaultGate />
  {:else}
    <AppShell>{@render children()}</AppShell>
    <Queue />
  {/if}
{/if}
