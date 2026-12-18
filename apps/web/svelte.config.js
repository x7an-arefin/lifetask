import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      pages: 'build',
      assets: 'build',
      fallback: 'index.html',
      strict: false
    }),
    alias: {
      '@core': 'src/lib/core',
      '@shared': 'src/lib/shared',
      '@features': 'src/lib/features'
    }
  }
};

export default config;
