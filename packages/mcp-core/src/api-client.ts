import type { ApiClientError, BinaryDownloadResult, LifetaskApiClient, LifetaskPrincipal } from './types.js'

export interface HttpFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>
}

export interface LifetaskApiClientOptions {
  baseUrl: string
  fetcher?: HttpFetcher
  principal: Pick<LifetaskPrincipal, 'userId' | 'email' | 'roles'>
  internalSecret?: string
  extraHeaders?: Record<string, string>
  nowMs?: () => number
}

export class LifetaskApiError extends Error {
  constructor(readonly apiError: ApiClientError) {
    super(`${apiError.code} (${apiError.status}): ${apiError.message}`)
    this.name = 'LifetaskApiError'
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0)
  return btoa(binary)
}

export function fromBase64(input: string): Uint8Array {
  const clean = input.replace(/\s+/g, '')
  const binary = atob(clean)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export async function signPrincipalHeaders(
  principal: Pick<LifetaskPrincipal, 'userId' | 'email' | 'roles'>,
  secret: string,
  nowMs: number
): Promise<Record<string, string>> {
  const payload = toBase64Url(
    new TextEncoder().encode(
      JSON.stringify({
        userId: principal.userId,
        email: principal.email ?? null,
        roles: principal.roles.length > 0 ? [...principal.roles] : ['user']
      })
    )
  )
  const ts = String(nowMs)
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign'
  ])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${ts}.${payload}`))
  return {
    'x-lifetask-service-principal': payload,
    'x-lifetask-service-ts': ts,
    'x-lifetask-service-signature': toBase64Url(new Uint8Array(sig))
  }
}

function buildUrl(baseUrl: string, path: string, query?: Record<string, string | number | boolean | undefined>): string {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = new URL(`${normalizedBase}${normalizedPath}`)
  if (query !== undefined) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

async function unwrapJsonResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return { deleted: true } as T
  const text = await response.text()
  let parsed: unknown = null
  if (text.length > 0) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
  }
  if (!response.ok) {
    const errObj =
      typeof parsed === 'object' && parsed !== null && 'error' in parsed && typeof parsed.error === 'object' && parsed.error !== null
        ? (parsed.error as Record<string, unknown>)
        : null
    throw new LifetaskApiError({
      status: response.status,
      code: typeof errObj?.code === 'string' ? errObj.code : `HTTP_${response.status}`,
      message: typeof errObj?.message === 'string' ? errObj.message : response.statusText || 'API request failed',
      retryable: typeof errObj?.retryable === 'boolean' ? errObj.retryable : response.status >= 500,
      ...(typeof errObj?.details === 'object' && errObj.details !== null ? { details: errObj.details as Record<string, unknown> } : {})
    })
  }
  if (typeof parsed === 'object' && parsed !== null && 'data' in parsed) {
    return (parsed as { data: T }).data
  }
  return parsed as T
}

export function createLifetaskApiClient(options: LifetaskApiClientOptions): LifetaskApiClient {
  const doFetch = options.fetcher ? options.fetcher.fetch.bind(options.fetcher) : globalThis.fetch

  const authHeaders = async (): Promise<Record<string, string>> => {
    const signed =
      options.internalSecret !== undefined && options.internalSecret.length >= 32
        ? await signPrincipalHeaders(options.principal, options.internalSecret, options.nowMs ? options.nowMs() : Date.now())
        : {}
    return { ...signed, ...(options.extraHeaders ?? {}) }
  }

  const jsonRequest = async <T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Record<string, string | number | boolean | undefined>,
    signal?: AbortSignal
  ): Promise<T> => {
    const headers: Record<string, string> = {
      ...(await authHeaders()),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {})
    }
    const response = await doFetch(buildUrl(options.baseUrl, path, query), {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal !== undefined ? { signal } : {})
    })
    return unwrapJsonResponse<T>(response)
  }

  return {
    get: (path, query, signal) => jsonRequest('GET', path, undefined, query, signal),
    post: (path, body, signal) => jsonRequest('POST', path, body, undefined, signal),
    patch: (path, body, signal) => jsonRequest('PATCH', path, body, undefined, signal),
    delete: (path, signal) => jsonRequest('DELETE', path, undefined, undefined, signal),
    async uploadFile<T>(filename: string, bytes: Uint8Array, contentType = 'application/octet-stream', signal?: AbortSignal): Promise<T> {
      const headers: Record<string, string> = {
        ...(await authHeaders()),
        'content-type': contentType,
        'x-filename': filename
      }
      const response = await doFetch(buildUrl(options.baseUrl, '/files'), {
        method: 'POST',
        headers,
        body: bytes as BodyInit,
        ...(signal !== undefined ? { signal } : {})
      })
      return unwrapJsonResponse<T>(response)
    },
    async downloadFile(path: string, signal?: AbortSignal): Promise<BinaryDownloadResult> {
      const headers = await authHeaders()
      const response = await doFetch(buildUrl(options.baseUrl, path), {
        method: 'GET',
        headers,
        ...(signal !== undefined ? { signal } : {})
      })
      if (!response.ok) return unwrapJsonResponse<never>(response)
      const buf = new Uint8Array(await response.arrayBuffer())
      const disposition = response.headers.get('content-disposition') ?? ''
      const match = /filename="?([^";]+)"?/i.exec(disposition)
      return {
        contentType: response.headers.get('content-type') ?? 'application/octet-stream',
        filename: match?.[1] ?? null,
        sizeBytes: buf.byteLength,
        base64: toBase64(buf)
      }
    }
  }
}
