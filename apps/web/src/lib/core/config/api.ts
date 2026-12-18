import { env } from '$env/dynamic/public';

const baseUrl = (env.PUBLIC_API_URL ?? '').replace(/\/+$/, '');

/**
 * Resolves a relative API path against `PUBLIC_API_URL` when deployed
 * separately from the API origin, or keeps it relative in local dev.
 */
export function apiUrl(path: string): string {
  if (!baseUrl || /^https?:\/\//i.test(path)) return path;
  return `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Sends a credentialed `fetch` request to the LifeTask API.
 */
export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(apiUrl(path), { credentials: 'include', ...init });
}
