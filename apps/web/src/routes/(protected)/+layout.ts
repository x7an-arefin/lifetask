import { error, redirect } from '@sveltejs/kit';
import { apiFetch } from '$lib/core/config/api';
import type { LayoutLoad } from './$types';

export const ssr = false;

export const load: LayoutLoad = async () => {
  const response = await apiFetch('/api/auth/get-session');
  if (response.status === 401) redirect(303, '/signin');
  if (!response.ok) error(503, 'Unable to verify your session.');

  const session = await response.json();
  if (!session?.user) redirect(303, '/signin');
  const result = await apiFetch('/user-vaults?limit=2', { cache: 'no-store' });
  if (!result.ok) error(503, 'Cannot verify vault status.');
  const rows = (await result.json()).data.items;
  if (!Array.isArray(rows) || rows.length > 1 || (rows[0] && rows[0].ownerId !== session.user.id))
    error(409, 'Ambiguous vault configuration.');
  return { owner: session.user.id as string, record: rows[0] ?? null };
};
