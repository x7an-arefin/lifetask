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
  const response = await fetch(path, { ...init, credentials: 'include', headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers } });
  const payload = await response.json().catch(() => null) as ApiEnvelope<T> | { error?: { message?: string; code?: string } } | null;
  if (!response.ok) {
    const error = payload && 'error' in payload ? payload.error : undefined;
    throw new ApiError(error?.message ?? `Request failed (${response.status})`, response.status, error?.code ?? 'REQUEST_FAILED');
  }
  return payload && 'data' in payload ? payload.data : payload as T;
}

/**
- @author arefin
- @description Serializes a JSON payload for a LifeTask API mutation
*/
export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}
