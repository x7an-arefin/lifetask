import { apiFetch } from '../config/api';
import { remember, recall, invalidate } from './cache';
import { open, seal, unlock, prepare, type VaultRecord } from './crypto';

const fields: Record<string, string[]> = {
  'calendar-events': ['title', 'description', 'location', 'videoJoinUrl'],
  'habit-groups': ['name'],
  'habit-logs': ['note'],
  'wellbeing-checkins': ['note', 'emotionsJson'],
  notes: ['title', 'content', 'tagsJson'],
  'quick-notes': ['content'],
  'journal-entries': ['title', 'content', 'happyMemoryExcerpt'],
  'journal-templates': ['name', 'content'],
  notebooks: ['name'],
  tasks: ['title', 'description', 'extractedLinksJson'],
  'task-subtasks': ['title'],
  goals: ['title', 'description'],
  areas: ['name', 'description'],
  habits: ['name', 'description'],
  contacts: ['firstName', 'lastName', 'nickname', 'customFieldsJson'],
  'contact-memories': ['content'],
  'time-blocks': ['title'],
  'calendar-connections': ['displayName', 'calendarUrl'],
  'habit-analytics/wellbeing/upsert': ['note', 'emotionsJson'],
  'crm-actions/reconnect': ['memoryContent'],
  'daily-planner/quick-note/promote': ['title']
};
const prefix = 'lt:v1:';
const cacheable = (path: string) =>
  !!fields[resource(path)] ||
  /^\/(task-workflows\/(prioritized|next|logbook)|daily-planner\/day|habit-analytics\/(matrix|wellbeing\/summary))\?/.test(
    path
  );
export async function saveCache(path: string, value: unknown, write: boolean) {
  if (!key || !('caches' in window)) return;
  if (write) await invalidate();
  else if (cacheable(path)) await remember(storagePrefix(), key, path, value);
}
export async function cached(path: string) {
  if (!key || !cacheable(path)) throw Error('Not available offline');
  const active = key;
  const value = await recall(storagePrefix(), active, path);
  if (key !== active) throw Error('Vault locked');
  await reveal(path, value);
  return value;
}

type Data = Record<string, unknown>;
export type Pending = {
  id: string;
  path: string;
  method: string;
  body?: string;
  base?: number;
  uncertain: boolean;
};
export const vault = $state({
  owner: '',
  record: null as VaultRecord | null,
  locked: false,
  setup: false,
  pending: [] as Pending[],
  review: false
});
let key: CryptoKey | null = null;
const versions = new Map<string, number>();
const channel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('lifetask-lock')
    : null;
if (channel)
  channel.onmessage = (event) => {
    if (event.data === vault.owner) location.reload();
  };
export function init(owner: string, record: VaultRecord | null) {
  key = null;
  versions.clear();
  Object.assign(vault, {
    owner,
    record,
    locked: !!record,
    setup: false,
    pending: [],
    review: false
  });
}
export function lock() {
  key = null;
  vault.locked = true;
  vault.pending = [];
  vault.review = false;
  versions.clear();
  channel?.postMessage(vault.owner);
}
export function clear() {
  if (vault.record) lock();
  init('', null);
}
function storagePrefix() {
  return `lifetask:${vault.owner}:${vault.record?.publicKey}:`;
}
async function assertOwner() {
  const response = await apiFetch('/api/auth/get-session', { cache: 'no-store' });
  if (!response.ok || (await response.json())?.user?.id !== vault.owner) {
    if (vault.record && !vault.locked) lock();
    throw Error('Sign in again');
  }
}
export async function configure(password: string, recovery: string, oldRecovery?: string) {
  const owner = vault.owner,
    prev = vault.record;
  const body = await prepare(owner, password, recovery, prev ?? undefined, oldRecovery);
  await assertOwner();
  if (vault.owner !== owner || prev !== vault.record) throw Error('Account changed');
  const response = await apiFetch('/user-vaults' + (prev ? `/${prev.id}` : ''), {
    method: prev ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-lifetask-expected-owner': owner,
      ...(prev && { 'x-lifetask-version': String(prev.updatedAt) })
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw Error('Could not store vault');
  vault.record = (await response.json()).data;
  channel?.postMessage(owner);
  await enter(password);
}
export async function enter(password: string) {
  const record = vault.record;
  if (!record) throw Error('No vault');
  const next = await unlock(vault.owner, record, password);
  const entries: Pending[] = [];
  const start = storagePrefix();
  for (const id of Object.keys(localStorage)
    .filter((id) => id.startsWith(start))
    .sort()) {
    entries.push({
      ...JSON.parse(await open(next, localStorage.getItem(id)!, id)),
      id
    });
  }
  if (record !== vault.record) throw Error('Account changed');
  key = next;
  vault.pending = entries;
  vault.locked = false;
  vault.setup = false;
}
export function hasVault() {
  return !!vault.record;
}
function resource(path: string) {
  return path
    .split('?')[0]
    .slice(1)
    .replace(/\/[0-9a-f-]{36}$/i, '');
}
export async function protect(path: string, init: RequestInit) {
  if (path === '/api/auth/sign-out') return init;
  if (!vault.owner) throw Error('Workspace inactive');
  init = {
    ...init,
    headers: { ...init.headers, 'x-lifetask-expected-owner': vault.owner }
  };
  if (!vault.record) return init;
  const active = key;
  if (!active) throw Error('Unlock your vault');
  if (path.startsWith('/shared-notes')) throw Error('Public sharing is disabled for vault workspaces');
  if (path.startsWith('/workspace-sync/search')) throw Error('Use local search in a protected workspace');
  const name = /^\/crm-actions\/contacts\/[^/]+\/reconnect$/.test(path)
      ? 'crm-actions/reconnect'
      : /^\/habit-analytics\/habits\/[^/]+\/track$/.test(path)
        ? 'habit-logs'
        : resource(path),
    columns = fields[name];
  if (!columns || typeof init.body !== 'string') return init;
  const data = JSON.parse(init.body);
  let changed = false;
  for (const column of columns) {
    const value = data[column];
    if (typeof value !== 'string') continue;
    data[column] =
      prefix + (await seal(active, value, `field:${column === 'memoryContent' ? 'content' : column}`));
    changed = true;
  }
  if (changed && name !== 'habit-logs' && name !== 'daily-planner/quick-note/promote') {
    data.isEncrypted = true;
    if (name !== 'crm-actions/reconnect') data.encryptionNonce = null;
    if ('wordCount' in data) data.wordCount = 0;
  }
  if (active !== key) throw Error('Vault locked');
  return { ...init, body: JSON.stringify(data) };
}
export async function reveal(path: string, value: unknown): Promise<void> {
  if (
    !vault.record ||
    !key ||
    !value ||
    typeof value !== 'object' ||
    path.startsWith('/workspace-sync/export')
  )
    return;
  const row = value as Data;
  if (typeof row.id === 'string' && typeof row.updatedAt === 'number' && path) {
    const source = resource(path);
    const target = ['task-workflows/prioritized', 'task-workflows/logbook'].includes(source)
      ? 'tasks'
      : source === 'habit-analytics/matrix'
        ? 'habits'
        : source;
    if (fields[target] || ['sync-devices', 'user-preferences'].includes(target))
      versions.set('/' + target + '/' + row.id, row.updatedAt);
  }
  for (const [column, item] of Object.entries(row)) {
    if (typeof item === 'string' && item.startsWith(prefix))
      row[column] = await open(key, item.slice(prefix.length), `field:${column}`);
    else if (item && typeof item === 'object') await reveal(path, item);
  }
}
// Preserve stale edits for explicit review instead of silently overwriting a newer record.
export async function checkVersion(path: string, init: RequestInit) {
  if (!key || !versions.has(path) || !['PATCH', 'DELETE'].includes(init.method ?? '')) return;
  const base = versions.get(path);
  init.headers = { ...init.headers, 'x-lifetask-version': String(base) };
  const current = await apiFetch(path, {
    cache: 'no-store',
    headers: { 'x-lifetask-expected-owner': vault.owner }
  });
  if (!current.ok) throw Error('Could not verify current record');
  if ((await current.json()).data.updatedAt !== base) {
    await enqueue(path, init, false);
    throw Error('Conflict: review pending changes');
  }
}
export async function enqueue(path: string, init: RequestInit, uncertain: boolean) {
  if (
    !key ||
    (!fields[resource(path)] && !['user-preferences', 'sync-devices'].includes(resource(path))) ||
    !['POST', 'PATCH', 'DELETE'].includes(init.method ?? '')
  )
    return false;
  const id = storagePrefix() + Date.now() + ':' + crypto.randomUUID();
  const entry: Pending = {
    id,
    path,
    method: init.method!,
    body: typeof init.body === 'string' ? init.body : undefined,
    base: versions.get(path),
    uncertain
  };
  const sealed = await seal(key, JSON.stringify(entry), id);
  localStorage.setItem(id, sealed);
  if (key) vault.pending.push(entry);
  return true;
}
export function discard(id: string) {
  localStorage.removeItem(id);
  vault.pending = vault.pending.filter((item) => item.id !== id);
}
export async function review(entry: Pending) {
  await assertOwner();
  const draft = entry.body ? JSON.parse(entry.body) : {};
  await reveal('', draft);
  let current;
  if (entry.method !== 'POST') {
    const response = await apiFetch(entry.path, {
      cache: 'no-store',
      headers: { 'x-lifetask-expected-owner': vault.owner }
    });
    if (!response.ok) throw Error('Record unavailable. Check your connection.');
    current = (await response.json()).data;
    await reveal('', current);
  }
  return { draft, current };
}
export async function replay(entry: Pending, reviewedVersion?: number) {
  const apply = async () => {
    if (!key || !localStorage.getItem(entry.id)) throw Error('Unlock and reload');
    const active = key;
    const { current } = await review(entry);
    if (active !== key || !entry.id.startsWith(storagePrefix())) throw Error('Unlock and reload');
    if (current && current.updatedAt !== reviewedVersion) throw Error('Record changed. Review again.');
    const body = entry.body ? JSON.parse(entry.body) : undefined;
    if (current && typeof current.revision === 'number' && body) body.revision = current.revision + 1;
    const response = await apiFetch(entry.path, {
      method: entry.method,
      headers: {
        'Content-Type': 'application/json',
        'x-lifetask-expected-owner': vault.owner,
        ...(current && { 'x-lifetask-version': String(reviewedVersion) })
      },
      body: JSON.stringify(body)
    });
    if (!response.ok) throw Error(`Sync failed (${response.status}). Draft retained.`);
    discard(entry.id);
    await invalidate().catch(() => {});
  };
  if (navigator.locks) await navigator.locks.request(entry.id, apply);
  else await apply();
}

// Fetch raw envelopes rather than using reveal(): never double-encrypt, and
// never copy a foreign owner's rows from an administrator's list response.
export async function migrateLegacy(apply: boolean, progress: (text: string) => void) {
  const active = key,
    owner = vault.owner;
  const check = () => {
    if (!active || active !== key || owner !== vault.owner || vault.pending.length)
      throw Error('Unlock and resolve drafts first');
  };
  check();
  const headers = { 'x-lifetask-expected-owner': owner };
  let count = 0,
    skipped = 0;
  for (const [name, columns] of Object.entries(fields)) {
    if (name.includes('/')) continue;
    for (let offset = 0; ; offset += 100) {
      check();
      progress(`Checking ${name} · ${count} ${apply ? 'encrypted' : 'eligible'}`);
      const response = await apiFetch(`/${name}?limit=100&offset=${offset}`, { headers, cache: 'no-store' });
      if (response.headers.get('x-lifetask-conditional-writes') !== '1') throw Error('Update API first');
      if (!response.ok) throw Error(`Could not scan ${name}`);
      const rows = (await response.json()).data.items;
      if (!Array.isArray(rows)) throw Error('Invalid page');
      for (const row of rows) {
        check();
        if (row.ownerId !== owner) continue;
        const patch: Data = {};
        let wrapped = false;
        for (const field of columns) {
          const value = row[field];
          if (typeof value !== 'string') continue;
          if (value.startsWith(prefix)) {
            await open(active!, value.slice(prefix.length), `field:${field}`);
            wrapped = true;
          } else patch[field] = value;
        }
        if (!Object.keys(patch).length) continue;
        if (row.encryptionNonce || (row.isEncrypted && !wrapped)) {
          skipped++;
          continue;
        }
        if (apply) {
          if (!Number.isSafeInteger(row.updatedAt) || !/^[a-f0-9-]{36}$/i.test(row.id))
            throw Error('Invalid record');
          if ('wordCount' in row) patch.wordCount = 0;
          const path = `/${name}/${row.id}`;
          check();
          const init = await protect(path, {
            method: 'PATCH',
            headers: {
              ...headers,
              'Content-Type': 'application/json',
              'x-lifetask-version': String(row.updatedAt)
            },
            body: JSON.stringify(patch)
          });
          check();
          const saved = await apiFetch(path, init);
          if (!saved.ok) throw Error(`Stopped at ${name} (${saved.status})`);
          await invalidate();
          const verified = await apiFetch(path, { headers, cache: 'no-store' });
          if (!verified.ok) throw Error('Verification failed');
          const current = (await verified.json()).data;
          for (const field of columns) {
            if (
              field in patch &&
              (!current[field]?.startsWith(prefix) ||
                (await open(active!, current[field].slice(prefix.length), `field:${field}`)) !== patch[field])
            )
              throw Error('Verification failed');
          }
        }
        count++;
      }
      if (rows.length < 100) break;
    }
  }
  return `${count} records ${apply ? 'encrypted and verified' : 'eligible'}. ${skipped} unsupported records skipped.`;
}
