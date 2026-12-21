<script lang="ts">
  import { MotionConfig } from '@humanspeak/svelte-motion';
  import { ModeWatcher } from 'mode-watcher';
  import { Toaster } from 'svelte-sonner';
  import { setLucideProps } from '@lucide/svelte/context';
  import '../app.css';

  let { children } = $props();

  setLucideProps({ strokeWidth: 1.75 });
</script>

<ModeWatcher defaultMode="dark" />
<MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
  <Toaster richColors position="bottom-center" />
  {@render children()}
</MotionConfig>
