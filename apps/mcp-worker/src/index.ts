import {
  OAuthProvider,
  insufficientScope,
  type OAuthProviderOptions,
  type OAuthResourceAuth
} from '@cloudflare/workers-oauth-provider'
import { createMcpHandler } from 'agents/mcp/server'
import {
  createLifetaskApiClient,
  createLifetaskMcpServer,
  hasLifetaskScope,
  lifetaskScopes,
  parseLifetaskScopes,
  type HttpFetcher,
  type LifetaskPrincipal,
  type LifetaskScope
} from '@lifetask/mcp-core'
import { handleAuthorizeRequest } from './authorize.js'
import {
  isLoopbackHostname,
  parseToolsetMode,
  resolveApiFetcher,
  resolveWorkerSettings,
  timingSafeEqualStrings,
  type AuthProps,
  type WorkerEnv,
  type WorkerSettings
} from './env.js'
import { renderHomePage } from './pages.js'
import { detectInsufficientScopeForMcpRequest } from './step-up.js'

export interface BuildMcpWorkerOptions {
  fetcher?: HttpFetcher
  nowMs?: () => number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readAuthProps(raw: unknown): Partial<AuthProps> | undefined {
  if (!isRecord(raw)) return undefined
  const scopesRaw = Array.isArray(raw.scopes) ? raw.scopes.filter((s): s is string => typeof s === 'string') : []
  const rolesRaw = Array.isArray(raw.roles) ? raw.roles.filter((r): r is string => typeof r === 'string') : []
  const authMethod =
    raw.authMethod === 'oauth' || raw.authMethod === 'static-token' || raw.authMethod === 'dev-bypass'
      ? raw.authMethod
      : 'oauth'
  return {
    ...(typeof raw.userId === 'string' ? { userId: raw.userId } : {}),
    email: typeof raw.email === 'string' ? raw.email : null,
    roles: rolesRaw,
    scopes: parseLifetaskScopes(scopesRaw),
    authMethod,
    ...(typeof raw.displayName === 'string' ? { displayName: raw.displayName } : {})
  }
}

function readResourceAuth(ctx: ExecutionContext): OAuthResourceAuth | undefined {
  if (!('auth' in ctx)) return undefined
  const raw = (ctx as { auth?: unknown }).auth
  if (!isRecord(raw) || typeof raw.token !== 'string' || typeof raw.audience !== 'string' || !Array.isArray(raw.scope)) {
    return undefined
  }
  return {
    token: raw.token,
    audience: raw.audience,
    scope: raw.scope.filter((s): s is string => typeof s === 'string'),
    ...(typeof raw.expiresAt === 'number' ? { expiresAt: raw.expiresAt } : {}),
    ...(typeof raw.userId === 'string' ? { userId: raw.userId } : {}),
    ...(typeof raw.clientId === 'string' ? { clientId: raw.clientId } : {})
  }
}

function resolvePrincipalFromContext(ctx: ExecutionContext): {
  principal: LifetaskPrincipal
  auth: OAuthResourceAuth | undefined
} {
  const props = 'props' in ctx ? readAuthProps(ctx.props) : undefined
  const auth = readResourceAuth(ctx)
  const userId = auth?.userId ?? props?.userId ?? ''
  const storedScopes = parseLifetaskScopes(props?.scopes ?? [])

  const grantedScopes: LifetaskScope[] =
    auth?.clientId && Array.isArray(auth.scope)
      ? parseLifetaskScopes(
          auth.scope.filter((scope) => storedScopes.length === 0 || storedScopes.includes(scope as LifetaskScope))
        )
      : storedScopes.length > 0
        ? storedScopes
        : parseLifetaskScopes(auth?.scope ?? [])

  return {
    principal: {
      userId,
      email: props?.email ?? null,
      roles: props?.roles && props.roles.length > 0 ? props.roles : ['user'],
      scopes: grantedScopes
    },
    auth
  }
}

async function handleMcpEndpoint(
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContext,
  settings: WorkerSettings,
  principal: LifetaskPrincipal,
  auth: OAuthResourceAuth | undefined,
  options: BuildMcpWorkerOptions
): Promise<Response> {
  if (!settings.internalSecret || settings.internalSecret.length < 32) {
    return new Response(
      JSON.stringify({
        error: 'server_misconfigured',
        message: 'INTERNAL_MCP_SECRET (min 32 chars) must be configured on lifetask-mcp.'
      }),
      { status: 500, headers: { 'content-type': 'application/json' } }
    )
  }

  const stepUp = await detectInsufficientScopeForMcpRequest(request, principal.scopes)
  if (stepUp && auth) {
    return insufficientScope(auth, stepUp.requiredScopes, stepUp.description)
  }

  const fetcher = resolveApiFetcher(env, settings, options.fetcher)
  const apiClient = createLifetaskApiClient({
    baseUrl: settings.apiBaseUrl,
    fetcher,
    principal: {
      userId: principal.userId,
      email: principal.email,
      roles: principal.roles
    },
    internalSecret: settings.internalSecret,
    ...(options.nowMs ? { nowMs: options.nowMs } : {})
  })

  const toolset = parseToolsetMode(request.url, settings.defaultToolset)
  const mcpHandler = createMcpHandler(
    () =>
      createLifetaskMcpServer({
        client: apiClient,
        principal,
        toolset,
        name: settings.serverName,
        version: settings.serverVersion
      }),
    {
      route: '/mcp',
      corsOptions: {
        origin: '*',
        methods: 'GET, POST, DELETE, OPTIONS',
        headers: 'Content-Type, Authorization, Accept, Mcp-Session-Id, Mcp-Protocol-Version',
        exposeHeaders: 'Mcp-Session-Id'
      },
      allowedHostnames: settings.allowedHostnames
    }
  )

  return mcpHandler(request, env, ctx)
}

function createOAuthProvider(settings: WorkerSettings, options: BuildMcpWorkerOptions): OAuthProvider<WorkerEnv> {
  const providerOptions: OAuthProviderOptions<WorkerEnv> = {
    apiRoute: '/mcp',
    apiHandler: {
      async fetch(request, env, ctx) {
        const currentSettings = resolveWorkerSettings(env)
        const { principal, auth } = resolvePrincipalFromContext(ctx)

        if (!principal.userId) {
          return new Response(
            JSON.stringify({ error: 'invalid_token', message: 'Authenticated user identity missing from token props.' }),
            { status: 401, headers: { 'content-type': 'application/json' } }
          )
        }

        if (auth && !hasLifetaskScope(principal.scopes, 'lifetask:read')) {
          return insufficientScope(auth, ['lifetask:read'], 'At least lifetask:read scope is required to access LifeTask MCP.')
        }

        return handleMcpEndpoint(request, env, ctx, currentSettings, principal, auth, options)
      }
    },
    defaultHandler: {
      async fetch(request, env) {
        const currentSettings = resolveWorkerSettings(env)
        const url = new URL(request.url)

        if (url.pathname === '/authorize') {
          const fetcher = resolveApiFetcher(env, currentSettings, options.fetcher)
          return handleAuthorizeRequest(request, env, currentSettings, fetcher)
        }

        if (url.pathname === '/' && request.method === 'GET') {
          return new Response(
            renderHomePage({
              appName: currentSettings.appName,
              serverName: currentSettings.serverName,
              serverVersion: currentSettings.serverVersion,
              mcpUrl: currentSettings.resource,
              origin: currentSettings.origin
            }),
            {
              status: 200,
              headers: { 'content-type': 'text/html; charset=utf-8' }
            }
          )
        }

        return new Response(JSON.stringify({ error: 'not_found', message: 'Route not found.' }), {
          status: 404,
          headers: { 'content-type': 'application/json' }
        })
      }
    },
    authorizeEndpoint: '/authorize',
    tokenEndpoint: '/oauth/token',
    clientRegistrationEndpoint: '/oauth/register',
    scopesSupported: [...lifetaskScopes],
    requiredScopes: ['lifetask:read'],
    clientIdMetadataDocumentEnabled: true,
    accessTokenTTL: 3600,
    refreshTokenTTL: 30 * 86_400,
    resourceMetadata: {
      resource: settings.resource,
      authorization_servers: [settings.origin],
      resource_name: `${settings.appName} MCP`
    },
    resolveExternalToken: async ({ token, env }) => {
      const currentSettings = resolveWorkerSettings(env)
      if (!currentSettings.staticApiToken) return null
      if (!(await timingSafeEqualStrings(token, currentSettings.staticApiToken))) return null
      return {
        props: currentSettings.staticPrincipal,
        audience: currentSettings.resource
      }
    },
    tokenExchangeCallback: async (exchangeOptions) => {
      const existing = readAuthProps(exchangeOptions.props)
      if (!existing) return
      const nextScopes = parseLifetaskScopes(exchangeOptions.scope)
      if (nextScopes.length === 0) return
      return {
        newProps: {
          ...existing,
          scopes: nextScopes
        }
      }
    }
  }

  return new OAuthProvider<WorkerEnv>(providerOptions)
}

export function buildMcpWorker(options: BuildMcpWorkerOptions = {}) {
  return {
    async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
      const url = new URL(request.url)
      const settings = resolveWorkerSettings(env)

      if (url.pathname === '/healthz' && request.method === 'GET') {
        return new Response(
          JSON.stringify({
            ok: true,
            service: settings.serverName,
            version: settings.serverVersion,
            oauth: settings.requireAuth,
            toolsetDefault: settings.defaultToolset,
            apiBaseUrl: settings.apiBaseUrl,
            useServiceBinding: settings.useServiceBinding,
            hasInternalSecret: Boolean(settings.internalSecret && settings.internalSecret.length >= 32),
            hasKvBinding: Boolean(env.OAUTH_KV)
          }),
          {
            status: 200,
            headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
          }
        )
      }

      if (!settings.requireAuth && url.pathname.startsWith('/mcp') && isLoopbackHostname(url.hostname)) {
        const devPrincipal: LifetaskPrincipal = {
          userId: settings.staticPrincipal.userId,
          email: settings.staticPrincipal.email,
          roles: settings.staticPrincipal.roles,
          scopes: settings.staticPrincipal.scopes
        }
        return handleMcpEndpoint(request, env, ctx, settings, devPrincipal, undefined, options)
      }

      return createOAuthProvider(settings, options).fetch(request, env, ctx)
    },

    async scheduled(_controller: ScheduledController, env: WorkerEnv, _ctx: ExecutionContext): Promise<void> {
      if (!env.OAUTH_KV) return
      const settings = resolveWorkerSettings(env)
      await createOAuthProvider(settings, options).purgeExpiredData(env, { batchSize: 100 })
    }
  }
}

export default buildMcpWorker()
