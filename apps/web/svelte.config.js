import adapter from '@sveltejs/adapter-auto';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter(),
    alias: {
      '@core': 'src/lib/core',
      '@shared': 'src/lib/shared',
      '@features': 'src/lib/features'
    }
  }
};

export default config;
