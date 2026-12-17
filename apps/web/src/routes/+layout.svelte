<script lang="ts">
  import { ModeWatcher } from 'mode-watcher';
  import { Toaster } from 'svelte-sonner';
  import { setLucideProps } from '@lucide/svelte/context';
  import '../app.css';

  let { children } = $props();

  setLucideProps({ strokeWidth: 1.75 });
</script>

<ModeWatcher defaultMode="dark" />
<Toaster richColors position="bottom-center" />
{@render children()}
