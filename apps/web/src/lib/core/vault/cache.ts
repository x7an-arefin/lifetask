import { open, seal } from './crypto';

// Cache only previously visited collection reads. Encrypt the entire payload, including
// metadata and older plaintext records. A live authenticated unlock is still required.
const cacheName = 'lifetask-v1';
async function address(scope: string, path: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scope + path));
  const id = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
  return new URL('/__private_cache__/' + id, location.origin).href;
}
export async function remember(scope: string, key: CryptoKey, path: string, value: unknown) {
  const id = await address(scope, path);
  const body = await seal(key, JSON.stringify(value), 'cache:' + id);
  const cache = await caches.open(cacheName);
  await cache.put(id, new Response(body));
}
export async function recall(scope: string, key: CryptoKey, path: string) {
  const id = await address(scope, path);
  const response = await (await caches.open(cacheName)).match(id);
  if (!response) throw Error('Not available offline');
  return JSON.parse(await open(key, await response.text(), 'cache:' + id));
}
export async function invalidate() {
  await caches.delete(cacheName);
}
