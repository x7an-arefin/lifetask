import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const apiProxy = {
  target: process.env.LIFETASK_API_URL ?? 'http://127.0.0.1:3000',
  changeOrigin: true,
  headers: { origin: process.env.LIFETASK_APP_ORIGIN ?? 'http://localhost:5173' },
  bypass(req: { headers?: Record<string, string | string[] | undefined>; url?: string }) {
    const accept = req.headers?.accept;
    if (typeof accept === 'string' && accept.includes('text/html')) {
      return req.url;
    }
    return undefined;
  }
};

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api/auth': apiProxy,
      '/tasks': apiProxy,
      '/areas': apiProxy,
      '/goals': apiProxy,
      '/habits': apiProxy,
      '/habit-logs': apiProxy,
      '/habit-groups': apiProxy,
      '/habit-analytics': apiProxy,
      '/emotion-presets': apiProxy,
      '/time-blocks': apiProxy,
      '/daily-planner': apiProxy,
      '/calendar-events': apiProxy,
      '/calendar-connections': apiProxy,
      '/journal-entries': apiProxy,
      '/journal-insights': apiProxy,
      '/journal-templates': apiProxy,
      '/notebooks': apiProxy,
      '/notes': apiProxy,
      '/public-notes': apiProxy,
      '/shared-notes': apiProxy,
      '/task-subtasks': apiProxy,
      '/files': apiProxy,
      '/user-preferences': apiProxy,
      '/user-vaults': apiProxy,
      '/focus-sessions': apiProxy,
      '/sync-devices': apiProxy,
      '/sync-changes': apiProxy,
      '/access-tokens': apiProxy,
      '/contacts': apiProxy,
      '/contact-memories': apiProxy,
      '/crm-actions': apiProxy,
      '/wellbeing-checkins': apiProxy,
      '/quick-notes': apiProxy,
      '/task-workflows': apiProxy,
      '/workspace-sync': apiProxy,
      '/integrations': apiProxy,
      '/docs': apiProxy,
      '/openapi.json': apiProxy
    }
  }
});
