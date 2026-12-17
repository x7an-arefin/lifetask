<script lang="ts">
  import AppShell from '@core/layouts/AppShell.svelte';
  import '../app.css';
  let { children } = $props();
</script>

<AppShell>{@render children()}</AppShell>
