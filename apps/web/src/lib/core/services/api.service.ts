import { apiFetch } from '../config/api';
import { cached, checkVersion, saveCache, protect, reveal, enqueue, hasVault, lock } from '../vault/vault.svelte';
export type ApiEnvelope<T> = { data: T };

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
- @author arefin
- @description Sends same-origin authenticated requests and unwraps the LifeTask API envelope
*/
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  init = await protect(path, init);
  let response: Response;
  const offline = !navigator.onLine;
  try {
    if (offline) throw new Error('Offline');
    await checkVersion(path, init);
    response = await apiFetch(path, {
      ...init,
      headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers }
    });
  } catch (cause) {
    if (cause instanceof Error && cause.message.startsWith('Conflict:')) throw cause;
    if (hasVault() && (!init.method || init.method === 'GET')) return cached(path);
    if (await enqueue(path, init, !offline))
      throw new ApiError('Draft saved on this browser. Review pending changes to sync.', 0, 'QUEUED');
    throw cause;
  }
  const payload = (await response.json().catch(() => null)) as
    ApiEnvelope<T> | { error?: { message?: string; code?: string } } | null;
  if (!response.ok) {
    if (response.status === 409) await enqueue(path, init, false);
    if (response.status === 401 && hasVault()) lock();
    const error = payload && 'error' in payload ? payload.error : undefined;
    throw new ApiError(
      error?.message ?? `Request failed (${response.status})`,
      response.status,
      error?.code ?? 'REQUEST_FAILED'
    );
  }
  const value = payload && 'data' in payload ? payload.data : (payload as T);
  await saveCache(path, value, !!init.method && init.method !== 'GET').catch(() => {});
  await reveal(path, value);
  return value;
}

/**
- @author arefin
- @description Serializes a JSON payload for a LifeTask API mutation
*/
export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}
