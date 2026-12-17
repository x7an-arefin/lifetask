import { lifetaskScopes, type LifetaskScope } from '@lifetask/mcp-core'

export interface AuthorizePageParams {
  appName: string
  clientName: string
  redirectHost: string
  actionUrl: string
  csrfToken: string
  requestedScopes: readonly LifetaskScope[]
  activeTab: 'signin' | 'signup'
  email?: string
  displayName?: string
  errorMessage?: string
}

const SCOPE_DESCRIPTIONS: Record<LifetaskScope, { label: string; summary: string }> = {
  'lifetask:read': {
    label: 'Read workspace data (lifetask:read)',
    summary: 'View Areas, Goals, Tasks, Daily Planner, Habits, Wellbeing, Notes, Journal entries, Contacts, and Files.'
  },
  'lifetask:write': {
    label: 'Modify workspace data (lifetask:write)',
    summary: 'Create, update, complete, and organize Tasks, Time Blocks, Habits, Notes, Journal entries, and Contacts.'
  },
  'lifetask:admin': {
    label: 'Workspace administration (lifetask:admin)',
    summary: 'Manage workspace preferences, destructive resets, and elevated administrative operations.'
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

const BASE_STYLES = `
:root {
  color-scheme: light dark;
  --bg: #0f172a;
  --card: #111c33;
  --border: #253352;
  --text: #e2e8f0;
  --muted: #94a3b8;
  --accent: #3b82f6;
  --accent-hover: #2563eb;
  --danger: #ef4444;
  --danger-bg: rgba(239, 68, 68, 0.14);
  --surface: #0b1325;
}
@media (prefers-color-scheme: light) {
  :root {
    --bg: #f1f5f9;
    --card: #ffffff;
    --border: #cbd5e1;
    --text: #0f172a;
    --muted: #475569;
    --accent: #2563eb;
    --accent-hover: #1d4ed8;
    --danger: #dc2626;
    --danger-bg: rgba(220, 38, 38, 0.08);
    --surface: #f8fafc;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: var(--bg);
  color: var(--text);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
}
.card {
  width: 100%;
  max-width: 460px;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 28px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.14);
  color: #60a5fa;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
h1 {
  margin: 12px 0 6px;
  font-size: 22px;
  line-height: 1.25;
}
p.lead {
  margin: 0 0 20px;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.5;
}
.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: var(--surface);
  padding: 4px;
  border-radius: 10px;
  border: 1px solid var(--border);
  margin-bottom: 18px;
}
.tab-btn {
  border: 0;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  color: var(--muted);
}
.tab-btn[data-active="true"] {
  background: var(--accent);
  color: #ffffff;
}
.alert {
  background: var(--danger-bg);
  border: 1px solid var(--danger);
  color: var(--danger);
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 13px;
  margin-bottom: 16px;
}
label.field-label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin: 12px 0 6px;
}
input.text-input {
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 14px;
}
.scopes {
  margin-top: 18px;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface);
}
.scopes-title {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
  margin: 0 0 10px;
}
.scope-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 13px;
  margin-top: 10px;
}
.scope-item:first-of-type { margin-top: 0; }
.scope-item strong { display: block; margin-bottom: 2px; }
.scope-item span { color: var(--muted); font-size: 12px; line-height: 1.4; display: block; }
.actions {
  display: flex;
  gap: 10px;
  margin-top: 22px;
}
.btn {
  flex: 1;
  padding: 11px 16px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
}
.btn-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}
.btn-primary:hover { background: var(--accent-hover); }
.hidden { display: none; }
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--surface);
  border: 1px solid var(--border);
}
ul.links {
  margin: 16px 0 0;
  padding-left: 18px;
  line-height: 1.8;
  font-size: 14px;
}
ul.links a { color: var(--accent); text-decoration: none; }
`

export function renderAuthorizePage(params: AuthorizePageParams): string {
  const requestedSet = new Set<LifetaskScope>(
    params.requestedScopes.length > 0 ? params.requestedScopes : ['lifetask:read', 'lifetask:write']
  )

  const scopeRows = lifetaskScopes
    .map((scope) => {
      const info = SCOPE_DESCRIPTIONS[scope]
      const checked = requestedSet.has(scope) ? 'checked' : ''
      return `<label class="scope-item">
        <input type="checkbox" name="scopes" value="${escapeHtml(scope)}" ${checked} />
        <div>
          <strong>${escapeHtml(info.label)}</strong>
          <span>${escapeHtml(info.summary)}</span>
        </div>
      </label>`
    })
    .join('\n')

  const isSignup = params.activeTab === 'signup'

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize ${escapeHtml(params.clientName)} — ${escapeHtml(params.appName)}</title>
  <style>${BASE_STYLES}</style>
</head>
<body>
  <main class="card">
    <span class="badge">${escapeHtml(params.appName)} MCP OAuth 2.1</span>
    <h1>Authorize ${escapeHtml(params.clientName)}</h1>
    <p class="lead">
      <strong>${escapeHtml(params.clientName)}</strong> requests access to your ${escapeHtml(params.appName)} workspace
      and will redirect back to <code>${escapeHtml(params.redirectHost)}</code>.
    </p>

    <div class="tabs" role="tablist">
      <button type="button" class="tab-btn" id="tab-signin" data-active="${isSignup ? 'false' : 'true'}">Sign in</button>
      <button type="button" class="tab-btn" id="tab-signup" data-active="${isSignup ? 'true' : 'false'}">Create account</button>
    </div>

    ${params.errorMessage ? `<div class="alert" role="alert">${escapeHtml(params.errorMessage)}</div>` : ''}

    <form method="post" action="${escapeHtml(params.actionUrl)}">
      <input type="hidden" name="csrfToken" value="${escapeHtml(params.csrfToken)}" />
      <input type="hidden" name="authMode" id="auth-mode" value="${isSignup ? 'signup' : 'signin'}" />
      <input type="hidden" name="timezone" id="tz-input" value="UTC" />

      <div id="signup-fields" class="${isSignup ? '' : 'hidden'}">
        <label class="field-label" for="displayName">Full name</label>
        <input class="text-input" id="displayName" name="displayName" type="text" autocomplete="name" value="${escapeHtml(params.displayName ?? '')}" placeholder="Jane Doe" />
      </div>

      <label class="field-label" for="email">Email</label>
      <input class="text-input" id="email" name="email" type="email" autocomplete="email" required value="${escapeHtml(params.email ?? '')}" placeholder="you@example.com" />

      <label class="field-label" for="password">Password</label>
      <input class="text-input" id="password" name="password" type="password" autocomplete="current-password" required minlength="8" />

      <div class="scopes">
        <p class="scopes-title">Permissions to grant</p>
        ${scopeRows}
      </div>

      <div class="actions">
        <button class="btn" type="submit" name="action" value="deny" formnovalidate>Cancel</button>
        <button class="btn btn-primary" type="submit" name="action" value="approve">Authorize</button>
      </div>
    </form>
  </main>
  <script>
    (function () {
      var modeInput = document.getElementById('auth-mode');
      var signupFields = document.getElementById('signup-fields');
      var tabSignin = document.getElementById('tab-signin');
      var tabSignup = document.getElementById('tab-signup');
      var pwInput = document.getElementById('password');
      var tzInput = document.getElementById('tz-input');
      try {
        var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz) tzInput.value = tz;
      } catch (e) {}
      function setMode(mode) {
        var isUp = mode === 'signup';
        modeInput.value = mode;
        signupFields.classList.toggle('hidden', !isUp);
        tabSignin.setAttribute('data-active', String(!isUp));
        tabSignup.setAttribute('data-active', String(isUp));
        pwInput.setAttribute('autocomplete', isUp ? 'new-password' : 'current-password');
      }
      tabSignin.addEventListener('click', function () { setMode('signin'); });
      tabSignup.addEventListener('click', function () { setMode('signup'); });
    })();
  </script>
</body>
</html>`
}

export function renderErrorPage(appName: string, title: string, message: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — ${escapeHtml(appName)}</title>
  <style>${BASE_STYLES}</style>
</head>
<body>
  <main class="card">
    <span class="badge">${escapeHtml(appName)} MCP OAuth 2.1</span>
    <h1>${escapeHtml(title)}</h1>
    <div class="alert">${escapeHtml(message)}</div>
  </main>
</body>
</html>`
}

export function renderHomePage(options: {
  appName: string
  serverName: string
  serverVersion: string
  mcpUrl: string
  origin: string
}): string {
  const compactUrl = `${options.mcpUrl}?toolset=compact`
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(options.appName)} MCP Server</title>
  <style>${BASE_STYLES}</style>
</head>
<body>
  <main class="card">
    <span class="badge">${escapeHtml(options.serverName)} v${escapeHtml(options.serverVersion)}</span>
    <h1>${escapeHtml(options.appName)} Remote MCP &amp; OAuth 2.1</h1>
    <p class="lead">
      Single-deployment Cloudflare Worker serving both OAuth 2.1 authorization and the remote Streamable HTTP MCP endpoint.
    </p>
    <p><strong>MCP Endpoint (Full, 82 tools):</strong><br/><code>${escapeHtml(options.mcpUrl)}</code></p>
    <p><strong>MCP Endpoint (Compact):</strong><br/><code>${escapeHtml(compactUrl)}</code></p>
    <ul class="links">
      <li><a href="${escapeHtml(options.origin)}/.well-known/oauth-protected-resource/mcp">OAuth Protected Resource Metadata</a></li>
      <li><a href="${escapeHtml(options.origin)}/.well-known/oauth-authorization-server">OAuth Authorization Server Metadata</a></li>
      <li><a href="${escapeHtml(options.origin)}/healthz">Health Check (/healthz)</a></li>
    </ul>
  </main>
</body>
</html>`
}
