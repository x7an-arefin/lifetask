import { runCoverage } from './mcp-coverage.mjs'
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { unstable_dev } from 'wrangler'
const dir = mkdtempSync(join(tmpdir(), 'lifetask-'))
const origin = 'http://127.0.0.1:18879',
  secret = crypto.randomUUID(),
  token = crypto.randomUUID()
const env = {
  PATH: process.env.PATH,
  NODE_ENV: 'development',
  APP_URL: origin,
  HOST: '127.0.0.1',
  PORT: '18879',
  RATE_LIMIT_MAX: process.argv.includes('--sustained') ? '100000' : '1000',
  DATABASE_PROVIDER: 'sqlite',
  SQLITE_PATH: join(dir, 'test.sqlite'),
  AUTH_PROVIDER: 'better-auth',
  AUTH_ALLOW_MOCK: 'false',
  BETTER_AUTH_SECRET: crypto.randomUUID(),
  STORAGE_SIGNING_SECRET: crypto.randomUUID(),
  STORAGE_LOCAL_DIR: dir,
  INTERNAL_MCP_SECRET: secret,
  CORS_ORIGINS: 'http://127.0.0.1:18877,http://127.0.0.1:18878',
  LOG_LEVEL: 'error',
}
const opts = { cwd: 'apps/api', env }
let server,
  worker,
  cookie = ''
async function start() {
  assert(!(await fetch(origin).catch(() => null)), 'API port in use')
  server = spawn(process.execPath, ['dist/main.js'], { ...opts, stdio: 'inherit' })
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error('API exited')
    if ((await fetch(origin + '/health/ready').catch(() => null))?.ok) return
    await delay(100)
  }
  throw Error('API not ready')
}
async function stop() {
  if (server && server.exitCode === null) {
    const done = once(server, 'exit')
    server.kill()
    await done
  }
}
async function api(path, body, method = body ? 'POST' : 'GET', status) {
  const r = await fetch(origin + path, {
    method,
    headers: { cookie, origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const result = await r.json().catch(() => null)
  assert(
    status ? r.status === status : r.ok,
    `${method} ${path} ${r.status} ${JSON.stringify(result?.error ?? result?.message)}`,
  )
  if (path.startsWith('/api/auth/sign-'))
    cookie = r.headers
      .getSetCookie()
      .map((s) => s.split(';')[0])
      .join('; ')
  return result?.data ?? result
}
let seq = 0
async function rpc(method, params, bearer = token, mode = 'full') {
  const r = await fetch('http://127.0.0.1:18877/mcp?toolset=' + mode, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${bearer}`,
      accept: 'application/json, text/event-stream',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++seq, method, params }),
  })
  const text = await r.text()
  assert(r.ok, `${r.status}: ${text.slice(0, 300)}`)
  const msg = JSON.parse(text.match(/^data: (.+)$/m)?.[1] ?? text)
  assert(!msg.error && !msg.result.isError, JSON.stringify(msg).slice(0, 500))
  return msg.result
}
async function startWorker(userId) {
  worker = await unstable_dev('apps/mcp-worker/src/index.ts', {
    persistTo: dir,
    logLevel: 'error',
    config: 'apps/mcp-worker/wrangler.jsonc',
    port: 18877,
    ip: '127.0.0.1',
    experimental: { disableExperimentalWarning: true },
    vars: {
      INTERNAL_MCP_SECRET: secret,
      MCP_API_TOKEN: token,
      MCP_API_TOKEN_USER_ID: userId,
      MCP_SERVER_URL: 'http://127.0.0.1:18877/mcp',
      LIFETASK_API_URL: origin,
    },
  })
}
async function run() {
  try {
    execFileSync(process.execPath, ['scripts/migrate.mjs', 'up'], opts)
    await start()
    if (process.argv.includes('--load')) return await (await import('./concurrent.mjs')).concurrent(origin)
    if (process.argv.includes('--browser')) {
      const { browserSuite } = await import('../apps/web/e2e/live.mjs')
      return await browserSuite({
        origin,
        startWorker,
        rpc,
        dir,
        db: env.SQLITE_PATH,
        async restore(file) {
          assert.equal(file, join(dir, 'restored.sqlite'))
          await stop()
          env.SQLITE_PATH = file
          await start()
        },
      })
    }
    const credentials = { email: 'qa@example.com', password: crypto.randomUUID() }
    await api('/tasks', undefined, 'GET', 401)
    await api('/api/auth/sign-up/email', { ...credentials, name: 'QA' })
    const user = (await api('/api/auth/get-session')).user
    assert.equal(user.email, credentials.email)
    cookie = ''
    await api('/api/auth/sign-in/email', credentials)
    const alice = cookie
    console.log('Signup and session OK')
    const saved = []
    async function create(path, body) {
      const { id } = await api('/' + path, body)
      assert(id)
      saved.push([`/${path}/${id}`, body])
      return id
    }
    const base = { isEncrypted: false, sortOrder: 0 },
      color = '#008877',
      date = '2027-01-15',
      startAt = Date.parse(date + 'T10:00Z')
    const areaId = await create('areas', {
      ...base,
      name: 'Inbox',
      color,
      workflow: 'simple',
      defaultSection: 'todo',
      showBadgeCount: true,
      isInbox: true,
      isArchived: false,
    })
    const task = {
      ...base,
      areaId,
      title: 'Daily',
      status: 'todo',
      isImportant: false,
      isUrgent: false,
      priority: 0,
      agedFromAt: Date.now(),
      progressPercent: 0,
      justCameUp: false,
      isPinned: false,
      isCompleted: false,
      scheduledDate: date,
      recurrenceRule: 'FREQ=DAILY',
    }
    const taskId = await create('tasks', task)
    const temp = '/tasks/' + (await api('/tasks', { ...task, title: 'Temporary', recurrenceRule: null })).id
    await api(temp, { title: 'Updated' }, 'PATCH')
    assert.equal((await api(temp)).title, 'Updated')
    await api(temp, undefined, 'DELETE')
    await api(temp, undefined, 'GET', 404)
    await create('task-subtasks', { ...base, taskId, title: 'Step one', isCompleted: false })
    console.log('Task CRUD and subtask OK')
    const habitId = await create('habits', {
      ...base,
      name: 'Walk',
      color,
      period: 'daily',
      trackingMode: 'count',
      targetCount: 1,
      polarity: 'positive',
      daysOfWeek: '1234567',
      currentStreak: 0,
      recordStreak: 0,
      isArchived: false,
    })
    await create('habit-logs', {
      habitId,
      logDate: date,
      weekKey: '2027-W02',
      count: 1,
      status: 'completed',
      loggedAt: startAt,
    })
    const content = 'Test entry',
      isEncrypted = false,
      wordCount = 2
    const noteId = await create('notes', {
      title: 'QA note',
      content,
      isPinned: false,
      isTemplate: false,
      isArchived: false,
      wordCount,
      isEncrypted,
    })
    const connectionId = await create('calendar-connections', {
      provider: 'local',
      displayName: 'Local',
      color,
      syncMode: 'manual',
      readOnly: false,
      isEnabled: true,
      isEncrypted,
    })
    const eventId = await create('calendar-events', {
      connectionId,
      externalUid: 'qa',
      title: 'Meeting',
      eventDate: date,
      startAt,
      endAt: startAt + 3600000,
      isAllDay: false,
      isEncrypted,
    })
    await create('journal-entries', {
      entryDate: date,
      yearMonth: '2027-01',
      year: '2027',
      content,
      isHappyMemory: false,
      wordCount,
      isEncrypted,
    })
    const deviceKey = 'laptop-1'
    await create('sync-devices', {
      deviceKey,
      deviceName: 'Laptop',
      platform: 'linux',
      appVersion: '1.0',
      lastSyncVersion: 0,
      lastSeenAt: Date.now(),
      isRevoked: false,
    })
    const changes = [
      {
        entityType: 'note',
        entityId: noteId,
        operation: 'upsert',
        encryptedDelta: 'payload',
        encryptionNonce: 'nonce',
      },
    ]
    assert.equal((await api('/workspace-sync/push', { deviceKey, changes })).acceptedCount, 1)
    saved.at(-1)[1].lastSyncVersion = 1
    delete saved.at(-1)[1].lastSeenAt
    const pull = '/workspace-sync/pull?sinceVersion=0'
    assert.equal((await api(pull + '&excludeDeviceKey=' + deviceKey)).changes.length, 0)
    cookie = ''
    await api('/api/auth/sign-up/email', { ...credentials, email: 'other@example.com', name: 'Other' })
    const otherCookie = cookie
    const otherArea = await api('/areas', saved.find(([path]) => path.startsWith('/areas/'))[1])
    const otherTask = await api('/tasks', {
      ...task,
      areaId: otherArea.id,
      title: 'Other account',
      recurrenceRule: null,
    })
    await api('/tasks/' + taskId, undefined, 'GET', 404)
    assert.equal((await api(pull)).changes.length, 0)
    await stop()
    await start()
    cookie = alice
    assert.equal((await api('/api/auth/get-session')).user.id, user.id)
    for (const [path, body] of saved) {
      const data = await api(path)
      for (const [key, value] of Object.entries(body)) assert.equal(data[key], value, `${path} ${key}`)
    }
    assert.equal((await api(pull)).changes[0].encryptedDelta, 'payload')
    console.log('Isolation, login, sync and restart persistence OK:', saved.length, 'records')
    assert((await api(`/task-workflows/tasks/${taskId}/complete`, { completed: true })).isCompleted)
    console.log(
      'Tasks after completing recurring task:',
      (await api('/tasks')).items.map((t) => [t.title, t.scheduledDate, t.isCompleted]),
    )
    await startWorker(user.id)
    assert.equal((await fetch('http://127.0.0.1:18877/mcp')).status, 401)
    await rpc('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'QA', version: '1' },
    })
    console.log('MCP tools:', (await rpc('tools/list', {})).tools.length)
    assert(JSON.stringify(await rpc('tools/call', { name: 'get_task', arguments: { id: taskId } })).includes(taskId))
    await rpc('tools/call', { name: 'create_note', arguments: { title: 'From MCP', content } })
    assert((await api('/notes')).items.some((n) => n.title === 'From MCP' && n.content === content))
    console.log('MCP read/write OK')
    const mcp = 'http://127.0.0.1:18877'
    const meta = await (await fetch(mcp + '/.well-known/oauth-authorization-server')).json()
    assert.equal(meta.registration_endpoint, mcp + '/oauth/register')
    const redirect_uri = 'http://127.0.0.1:9999/callback'
    async function grant(scope) {
      const registration = await fetch(meta.registration_endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          client_name: 'QA',
          redirect_uris: [redirect_uri],
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
        }),
      })
      assert.equal(registration.status, 201)
      const { client_id } = await registration.json()
      const authUrl =
        mcp +
        '/authorize?' +
        new URLSearchParams({
          client_id,
          redirect_uri,
          response_type: 'code',
          scope,
          state: 'qa',
          code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
          code_challenge_method: 'S256',
          resource: mcp + '/mcp',
        })
      const page = await fetch(authUrl)
      const csrfToken = (await page.text()).match(/name="csrfToken" value="([^"]+)"/)?.[1]
      assert(csrfToken)
      const approval = await fetch(authUrl, {
        method: 'POST',
        redirect: 'manual',
        headers: { cookie: page.headers.get('set-cookie').split(';')[0] },
        body: new URLSearchParams({
          csrfToken,
          authMode: 'signin',
          ...credentials,
          action: 'approve',
          scopes: scope,
        }),
      })
      assert.equal(approval.status, 302)
      const callback = new URL(approval.headers.get('location'))
      assert.equal(callback.searchParams.get('state'), 'qa')
      const exchange = await fetch(mcp + '/oauth/token', {
        method: 'POST',
        body: new URLSearchParams({
          client_id,
          redirect_uri,
          grant_type: 'authorization_code',
          code: callback.searchParams.get('code'),
          code_verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
        }),
      })
      assert.equal(exchange.status, 200)
      return { client_id, ...(await exchange.json()) }
    }
    const { client_id, access_token, refresh_token } = await grant('lifetask:read')
    assert(access_token)
    assert(
      JSON.stringify(await rpc('tools/call', { name: 'get_task', arguments: { id: taskId } }, access_token)).includes(
        taskId,
      ),
    )
    console.log('OAuth PKCE read OK')
    await assert.rejects(
      rpc('tools/call', { name: 'create_note', arguments: { title: 'Denied', content } }, access_token),
      /403: .*insufficient_scope/,
    )
    assert(!(await api('/notes')).items.some((n) => n.title === 'Denied'))
    console.log('Read-only scope enforcement OK')
    async function successor(id, date) {
      const children = (await api('/tasks?limit=100')).items.filter(
        (t) => t.source === 'recurrence' && t.sourceId === id,
      )
      assert.equal(children.length, 1)
      assert.equal(children[0].scheduledDate, date)
      assert.equal(children[0].isCompleted, false)
      return children[0].id
    }
    const daily = await successor(taskId, '2027-01-16')
    await api('/tasks/' + daily, { title: 'Edited successor' }, 'PATCH')
    for (const completed of [true, false, true]) {
      await rpc('tools/call', { name: 'complete_task', arguments: { id: taskId, completed } })
      assert.equal((await api('/tasks/' + taskId)).isCompleted, completed)
      assert.equal(await successor(taskId, '2027-01-16'), daily)
    }
    assert.equal((await api('/tasks/' + daily)).title, 'Edited successor')
    assert.equal((await api('/task-subtasks')).items.filter((t) => t.taskId === daily && !t.isCompleted).length, 1)
    for (const [frequency, start, dates] of [
      ['WEEKLY', '2027-12-28', ['2028-01-04']],
      ['MONTHLY', '2027-01-31', ['2027-02-28', '2027-03-31']],
      ['YEARLY', '2028-02-29', ['2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']],
    ]) {
      let { id } = await api('/tasks', {
        ...task,
        title: frequency,
        recurrenceRule: 'FREQ=' + frequency,
        scheduledDate: start,
      })
      for (const date of dates) {
        await api('/tasks/' + id, { isCompleted: true }, 'PATCH')
        id = await successor(id, date)
      }
    }
    console.log('Daily, weekly, monthly, yearly, MCP reopen and duplicate prevention OK')
    // Separate client registrations keep all three consent grants active concurrently.
    const write = await grant('lifetask:write')
    const { access_token: admin } = await grant('lifetask:admin')
    await assert.rejects(
      rpc('tools/call', { name: 'delete_task', arguments: { id: otherTask.id } }, admin),
      /NOT_FOUND|Task not found/,
    )
    const primaryCookie = cookie
    cookie = otherCookie
    assert.equal((await api('/tasks/' + otherTask.id)).title, 'Other account')
    cookie = primaryCookie
    console.log('Cross-account admin delete denied OK')
    await runCoverage({
      api,
      rpc,
      read: access_token,
      write: write.access_token,
      admin,
      eventId,
      date,
      taskId,
      compact: process.argv.includes('--compact'),
    })
    assert.equal(meta.token_endpoint, mcp + '/oauth/token')
    assert.equal(meta.revocation_endpoint, mcp + '/oauth/token')
    const postToken = (path, params) =>
      fetch(path === 'revoke' ? meta.revocation_endpoint : meta.token_endpoint, {
        method: 'POST',
        body: new URLSearchParams({ client_id, ...params }),
      })
    const refresh = (refresh_token) => postToken('token', { grant_type: 'refresh_token', refresh_token })
    assert(refresh_token)
    const refreshed = await refresh(refresh_token)
    assert.equal(refreshed.status, 200)
    const rotated = await refreshed.json()
    assert(rotated.refresh_token && rotated.access_token && rotated.access_token !== access_token)
    const readTask = () => rpc('tools/call', { name: 'get_task', arguments: { id: taskId } }, rotated.access_token)
    assert(JSON.stringify(await readTask()).includes(taskId))
    await assert.rejects(
      rpc('tools/call', { name: 'create_note', arguments: { title: 'Denied' } }, rotated.access_token),
      /403: .*insufficient_scope/,
    )
    assert.equal(
      (await postToken('revoke', { token: rotated.access_token, token_type_hint: 'access_token' })).status,
      200,
    )
    await assert.rejects(readTask(), /401:/)
    assert.equal(
      (await postToken('revoke', { token: rotated.refresh_token, token_type_hint: 'refresh_token' })).status,
      200,
    )
    const rejected = await refresh(rotated.refresh_token)
    assert.equal((await rejected.json()).error, 'invalid_grant')
    console.log('OAuth refresh, access and refresh revocation OK')
  } finally {
    await worker?.stop()
    await stop()
    rmSync(dir, { recursive: true, force: true })
  }
}
await run()
