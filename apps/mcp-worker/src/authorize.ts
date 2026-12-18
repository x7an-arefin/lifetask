import type { AuthRequest } from '@cloudflare/workers-oauth-provider'
import {
  createLifetaskApiClient,
  findLifetaskTool,
  parseLifetaskScopes,
  type HttpFetcher,
  type LifetaskScope
} from '@lifetask/mcp-core'
import {
  isLoopbackHostname,
  normalizeScopes,
  timingSafeEqualStrings,
  type AuthProps,
  type WorkerEnv,
  type WorkerSettings
} from './env.js'
import { renderAuthorizePage, renderErrorPage } from './pages.js'

const CSRF_COOKIE_NAME = 'lifetask_oauth_csrf'

interface BetterAuthResponse {
  user?: {
    id?: string
    email?: string | null
    name?: string | null
    role?: string | null
  }
  message?: string
  error?: { message?: string } | string
}

function htmlResponse(html: string, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-frame-options': 'DENY',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'",
      ...(extraHeaders ?? {})
    }
  })
}

function readCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('cookie')
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim())
    }
  }
  return null
}

function buildCsrfCookie(token: string, requestUrl: string): string {
  const url = new URL(requestUrl)
  const secure = url.protocol === 'https:' && !isLoopbackHostname(url.hostname) ? '; Secure' : ''
  return `${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/authorize; HttpOnly; SameSite=Lax; Max-Age=900${secure}`
}

async function resolveClientDisplayName(env: WorkerEnv, oauthReq: AuthRequest): Promise<{ clientName: string; redirectHost: string }> {
  let clientName = oauthReq.clientId
  try {
    const clientInfo = await env.OAUTH_PROVIDER?.lookupClient(oauthReq.clientId)
    if (clientInfo?.clientName) {
      clientName = clientInfo.clientName
    }
  } catch {
    // Fall back to clientId when client metadata lookup fails
  }
  let redirectHost = oauthReq.redirectUri
  try {
    redirectHost = new URL(oauthReq.redirectUri).host
  } catch {
    // Preserve raw redirectUri if unparseable
  }
  return { clientName, redirectHost }
}

async function authenticateWithLifetaskApi(
  fetcher: HttpFetcher,
  settings: WorkerSettings,
  mode: 'signin' | 'signup',
  email: string,
  password: string,
  displayName: string
): Promise<
  | { ok: true; user: { id: string; email: string | null; name: string | null; roles: string[] } }
  | { ok: false; message: string; status: number }
> {
  const endpoint = mode === 'signup' ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email'
  const baseUrl = settings.apiBaseUrl.endsWith('/') ? settings.apiBaseUrl.slice(0, -1) : settings.apiBaseUrl
  const payload =
    mode === 'signup'
      ? { email, password, name: displayName.trim() || email.split('@')[0] || 'LifeTask User' }
      : { email, password }

  const response = await fetcher.fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  })

  let parsed: BetterAuthResponse | null = null
  try {
    parsed = (await response.json()) as BetterAuthResponse
  } catch {
    parsed = null
  }

  if (!response.ok || !parsed?.user?.id) {
    const errMsg =
      typeof parsed?.error === 'string'
        ? parsed.error
        : parsed?.error?.message ?? parsed?.message ?? (mode === 'signup' ? 'Unable to create account.' : 'Invalid email or password.')
    return { ok: false, message: errMsg, status: response.status >= 400 && response.status < 500 ? 401 : 502 }
  }

  const rawRole = parsed.user.role
  const roles =
    typeof rawRole === 'string' && rawRole.length > 0
      ? rawRole.split(',').map((item) => item.trim()).filter(Boolean)
      : ['user']

  return {
    ok: true,
    user: {
      id: parsed.user.id,
      email: parsed.user.email ?? email,
      name: parsed.user.name ?? null,
      roles
    }
  }
}

export async function seedStarterWorkspace(
  fetcher: HttpFetcher,
  settings: WorkerSettings,
  user: { id: string; email: string | null; roles: string[] },
  timezone: string
): Promise<void> {
  if (!settings.internalSecret || settings.internalSecret.length < 32) return
  const initTool = findLifetaskTool('initialize_workspace_defaults')
  if (!initTool) return

  const client = createLifetaskApiClient({
    baseUrl: settings.apiBaseUrl,
    fetcher,
    principal: {
      userId: user.id,
      email: user.email,
      roles: user.roles
    },
    internalSecret: settings.internalSecret
  })

  const parsedInput = initTool.inputSchema.parse({
    timezone: timezone.trim() || 'UTC',
    defaultAreaName: 'Personal Life',
    defaultWorkflow: 'now_later'
  })
  await initTool.execute(client, parsedInput)
}

export async function handleAuthorizeRequest(
  request: Request,
  env: WorkerEnv,
  settings: WorkerSettings,
  fetcher: HttpFetcher
): Promise<Response> {
  const oauth = env.OAUTH_PROVIDER
  if (!oauth) {
    return htmlResponse(renderErrorPage(settings.appName, 'Configuration Error', 'OAUTH_PROVIDER binding is unavailable.'), 500)
  }

  let oauthReq: AuthRequest
  try {
    oauthReq = await oauth.parseAuthRequest(request)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid OAuth authorization request.'
    return htmlResponse(renderErrorPage(settings.appName, 'Invalid Authorization Request', message), 400)
  }

  if (!oauthReq.clientId) {
    return htmlResponse(renderErrorPage(settings.appName, 'Invalid Client', 'Missing client_id in authorization request.'), 400)
  }

  const { clientName, redirectHost } = await resolveClientDisplayName(env, oauthReq)
  const requestedScopes = normalizeScopes(oauthReq.scope)
  const reqUrl = new URL(request.url)
  const actionUrl = `${reqUrl.pathname}${reqUrl.search}`

  if (request.method === 'GET') {
    const csrfToken = crypto.randomUUID()
    return htmlResponse(
      renderAuthorizePage({
        appName: settings.appName,
        clientName,
        redirectHost,
        actionUrl,
        csrfToken,
        requestedScopes,
        activeTab: 'signin'
      }),
      200,
      { 'set-cookie': buildCsrfCookie(csrfToken, request.url) },
      oauthReq.redirectUri
    )
  }

  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, POST' } })
  }

  const formData = await request.formData()
  const action = String(formData.get('action') ?? 'approve')
  const authMode: 'signin' | 'signup' = String(formData.get('authMode') ?? 'signin') === 'signup' ? 'signup' : 'signin'
  const submittedCsrf = String(formData.get('csrfToken') ?? '')
  const cookieCsrf = readCookie(request, CSRF_COOKIE_NAME) ?? ''
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const displayName = String(formData.get('displayName') ?? '').trim()
  const timezone = String(formData.get('timezone') ?? 'UTC').trim() || 'UTC'

  const renderFormError = async (status: number, message: string): Promise<Response> => {
    const freshCsrf = crypto.randomUUID()
    return htmlResponse(
      renderAuthorizePage({
        appName: settings.appName,
        clientName,
        redirectHost,
        actionUrl,
        csrfToken: freshCsrf,
        requestedScopes,
        activeTab: authMode,
        email,
        displayName,
        errorMessage: message
      }),
      status,
      { 'set-cookie': buildCsrfCookie(freshCsrf, request.url) },
      oauthReq.redirectUri
    )
  }

  if (!cookieCsrf || !submittedCsrf || !(await timingSafeEqualStrings(cookieCsrf, submittedCsrf))) {
    return renderFormError(403, 'Session expired or invalid form token. Please submit again.')
  }

  if (action === 'deny') {
    const deniedUrl = new URL(oauthReq.redirectUri)
    deniedUrl.searchParams.set('error', 'access_denied')
    deniedUrl.searchParams.set('error_description', 'User denied the authorization request.')
    if (oauthReq.state) deniedUrl.searchParams.set('state', oauthReq.state)
    return Response.redirect(deniedUrl.toString(), 302)
  }

  if (!email || password.length < 8) {
    return renderFormError(400, 'Please enter a valid email address and password (at least 8 characters).')
  }

  const submittedScopes = formData.getAll('scopes').map((entry) => String(entry))
  const approvedScopes = normalizeScopes(
    parseLifetaskScopes(submittedScopes).length > 0 ? submittedScopes : requestedScopes
  )

  const authResult = await authenticateWithLifetaskApi(fetcher, settings, authMode, email, password, displayName)
  if (!authResult.ok) {
    return renderFormError(authResult.status, authResult.message)
  }

  if (authMode === 'signup') {
    try {
      await seedStarterWorkspace(fetcher, settings, authResult.user, timezone)
    } catch {
      // Best-effort workspace seeding should never block OAuth authorization completion
    }
  }

  const props: AuthProps = {
    userId: authResult.user.id,
    email: authResult.user.email,
    roles: authResult.user.roles,
    scopes: approvedScopes,
    authMethod: 'oauth',
    displayName: authResult.user.name
  }

  const { redirectTo } = await oauth.completeAuthorization({
    request: oauthReq,
    userId: authResult.user.id,
    metadata: {
      label: authResult.user.email ?? authResult.user.id,
      authMode
    },
    scope: approvedScopes,
    props
  })

  return Response.redirect(redirectTo, 302)
}
