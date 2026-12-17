import type { OAuthHelpers } from '@cloudflare/workers-oauth-provider'
import { hasLifetaskScope, parseLifetaskScopes, type HttpFetcher, type LifetaskScope, type ToolsetMode } from '@lifetask/mcp-core'

export interface WorkerEnv {
  OAUTH_KV?: KVNamespace
  LIFETASK_API?: Fetcher
  OAUTH_PROVIDER?: OAuthHelpers
  MCP_SERVER_NAME?: string
  MCP_SERVER_VERSION?: string
  MCP_SERVER_URL?: string
  MCP_TOOLSET_DEFAULT?: string
  ALLOWED_HOSTNAMES?: string
  LIFETASK_API_URL?: string
  LIFETASK_USE_SERVICE_BINDING?: string
  LIFETASK_APP_NAME?: string
  MCP_OAUTH_REQUIRE_AUTH?: string
  INTERNAL_MCP_SECRET?: string
  MCP_API_TOKEN?: string
  MCP_API_TOKEN_USER_ID?: string
  MCP_API_TOKEN_EMAIL?: string
  MCP_API_TOKEN_ROLES?: string
  MCP_API_TOKEN_SCOPES?: string
}

export interface AuthProps extends Record<string, unknown> {
  userId: string
  email: string | null
  roles: string[]
  scopes: LifetaskScope[]
  authMethod: 'oauth' | 'static-token' | 'dev-bypass'
  displayName?: string | null
}

export interface WorkerSettings {
  serverName: string
  serverVersion: string
  serverUrl: string
  origin: string
  resource: string
  defaultToolset: ToolsetMode
  allowedHostnames: string[]
  apiBaseUrl: string
  useServiceBinding: boolean
  appName: string
  requireAuth: boolean
  internalSecret?: string
  staticApiToken?: string
  staticPrincipal: AuthProps
}

function normalizeUrl(raw: string | undefined, fallback: string): URL {
  try {
    return new URL((raw ?? fallback).trim())
  } catch {
    return new URL(fallback)
  }
}

export function isLoopbackHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '::1' || lower === '[::1]'
}

export function parseCsvOrSpaceList(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(/[,\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

export function resolveWorkerSettings(env: WorkerEnv): WorkerSettings {
  const mcpUrl = normalizeUrl(env.MCP_SERVER_URL, 'http://localhost:8787/mcp')
  const pathname = mcpUrl.pathname.replace(/\/+$/, '') || '/mcp'
  const origin = mcpUrl.origin
  const resource = `${origin}${pathname}`

  const apiUrl = normalizeUrl(env.LIFETASK_API_URL, 'http://localhost:8789')
  const apiBaseUrl = apiUrl.origin + (apiUrl.pathname === '/' ? '' : apiUrl.pathname.replace(/\/+$/, ''))

  const hostSet = new Set<string>(parseCsvOrSpaceList(env.ALLOWED_HOSTNAMES).map((host) => host.toLowerCase()))
  hostSet.add(mcpUrl.hostname.toLowerCase())
  if (isLoopbackHostname(mcpUrl.hostname)) {
    hostSet.add('localhost')
    hostSet.add('127.0.0.1')
  }

  const rawStaticScopes = parseLifetaskScopes(parseCsvOrSpaceList(env.MCP_API_TOKEN_SCOPES))
  const staticScopes: LifetaskScope[] =
    rawStaticScopes.length > 0 ? rawStaticScopes : ['lifetask:read', 'lifetask:write', 'lifetask:admin']
  const staticRoles = parseCsvOrSpaceList(env.MCP_API_TOKEN_ROLES)

  const defaultToolset: ToolsetMode = env.MCP_TOOLSET_DEFAULT?.trim().toLowerCase() === 'compact' ? 'compact' : 'full'
  const requireAuth = env.MCP_OAUTH_REQUIRE_AUTH?.trim().toLowerCase() !== 'false'
  const useServiceBinding =
    Boolean(env.LIFETASK_API) &&
    (env.LIFETASK_USE_SERVICE_BINDING?.trim().toLowerCase() === 'true' || !isLoopbackHostname(apiUrl.hostname))

  return {
    serverName: env.MCP_SERVER_NAME?.trim() || 'lifetask-mcp',
    serverVersion: env.MCP_SERVER_VERSION?.trim() || '0.1.0',
    serverUrl: resource,
    origin,
    resource,
    defaultToolset,
    allowedHostnames: Array.from(hostSet),
    apiBaseUrl,
    useServiceBinding,
    appName: env.LIFETASK_APP_NAME?.trim() || 'LifeTask',
    requireAuth,
    ...(env.INTERNAL_MCP_SECRET?.trim() ? { internalSecret: env.INTERNAL_MCP_SECRET.trim() } : {}),
    ...(env.MCP_API_TOKEN?.trim() ? { staticApiToken: env.MCP_API_TOKEN.trim() } : {}),
    staticPrincipal: {
      userId: env.MCP_API_TOKEN_USER_ID?.trim() || 'lifetask-static-token',
      email: env.MCP_API_TOKEN_EMAIL?.trim() || null,
      roles: staticRoles.length > 0 ? staticRoles : ['user'],
      scopes: staticScopes,
      authMethod: 'static-token',
      displayName: 'Personal Access Token'
    }
  }
}

export function resolveApiFetcher(env: WorkerEnv, settings: WorkerSettings, customFetcher?: HttpFetcher): HttpFetcher {
  if (customFetcher) return customFetcher
  if (settings.useServiceBinding && env.LIFETASK_API) {
    const binding = env.LIFETASK_API
    return {
      fetch: (input, init) => binding.fetch(input, init)
    }
  }
  return {
    fetch: (input, init) => globalThis.fetch(input, init)
  }
}

export function parseToolsetMode(requestUrl: string, fallback: ToolsetMode): ToolsetMode {
  try {
    const mode = new URL(requestUrl).searchParams.get('toolset')?.trim().toLowerCase()
    if (mode === 'compact') return 'compact'
    if (mode === 'full') return 'full'
    return fallback
  } catch {
    return fallback
  }
}

export async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder()
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b))
  ])
  const bytesA = new Uint8Array(hashA)
  const bytesB = new Uint8Array(hashB)
  let diff = 0
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0)
  }
  return diff === 0 && a.length === b.length
}

export function normalizeScopes(raw: readonly string[] | undefined): LifetaskScope[] {
  const parsed = parseLifetaskScopes(raw ?? [])
  if (parsed.length === 0) return ['lifetask:read']
  return parsed
}

export function satisfiesScope(granted: readonly LifetaskScope[], required: LifetaskScope): boolean {
  return hasLifetaskScope(granted, required)
}
