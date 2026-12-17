<script lang="ts">
  import AppShell from '@core/layouts/AppShell.svelte';
  let { children } = $props();
</script>

<AppShell>
  {@render children()}
</AppShell>
