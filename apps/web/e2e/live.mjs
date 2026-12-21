import { vaultSync } from './vault-sync.mjs'
import { chromium, firefox, webkit, expect } from '@playwright/test'
import { preview } from 'vite'
import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
const url = 'http://127.0.0.1:18878'
export async function browserSuite({ origin, startWorker, rpc, db, dir, restore }) {
  const cwd = process.cwd()
  process.env.LIFETASK_API_URL = origin
  process.env.LIFETASK_APP_ORIGIN = url
  let server, browser, page
  try {
    process.chdir(fileURLToPath(new URL('../', import.meta.url)))
    server = await preview({ preview: { host: '127.0.0.1', port: 18878, strictPort: true } })
    process.chdir(cwd)
    if (process.argv.includes('--vault'))
      return await (await import('./vault-ui.mjs')).vaultUI({ url, db, dir, restore })
    const engine = process.env.BROWSER_ENGINE ?? 'chromium'
    browser = await { chromium, firefox, webkit }[engine].launch({
      executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
    })
    const errors = []
    const context = await browser.newContext({ baseURL: url, viewport: { width: 1440, height: 960 } })
    page = await context.newPage()
    page.setDefaultTimeout(4500)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`)
    })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => button(name).click()
    const text = (label) => page.getByText(label, { exact: true }).first()
    const fill = (id, value) => page.locator('#' + id).fill(value)
    const submit = () => page.locator('form button[type=submit]:visible').last().click()
    const email = 'browser@example.com',
      password = crypto.randomUUID()
    async function auth(p, signup = false) {
      await p.goto('/signin')
      await p.getByLabel('Email address').waitFor()
      if (signup) {
        await p.getByText('Create an account').click()
        await p.getByLabel('Your name').fill('QA')
      }
      await p.getByLabel('Email address').fill(email)
      await p.getByLabel('Password').fill(password)
      await p.getByRole('button', { name: signup ? 'Create account' : 'Sign in', exact: true }).click()
      await p.waitForURL('**/tasks', { timeout: 6000 })
    }
    async function get(path, ctx = context) {
      const r = await ctx.request.get(url + path)
      assert(r.ok(), `${path}: ${r.status()}`)
      const data = await r.json()
      return data?.data ?? data
    }
    await auth(page, true)
    const user = (await get('/api/auth/get-session')).user
    await click('Sign out')
    await page.waitForURL('**/signin')
    assert((await get('/api/auth/get-session')) === null)
    await auth(page)
    await startWorker(user.id)
    console.log('Registration, sign out and login OK')
    async function create(route, open, id, value, extra) {
      await page.goto('/' + route)
      await click(open)
      await fill(id, value)
      await extra?.()
      await submit()
      await expect(text(value)).toBeVisible()
    }
    const edit = async (kind, id, value, extra) => {
      await click('Edit ' + kind)
      await fill(id, value)
      await extra?.()
      await submit()
      await expect(text(value)).toBeVisible()
    }
    const remove = async (kind, value, confirmLabel) => {
      await click('Delete ' + kind)
      if (confirmLabel) await click(confirmLabel)
      await expect(text(value)).toHaveCount(0)
    }
    await create('areas', 'New Area', 'area-name', 'QA Space')
    await edit('area', 'area-name', 'Main Space')
    const areaId = (await get('/areas')).items[0].id
    await create('tasks', 'New Task', 'task-title', 'Browser Task', async () => {
      await page.locator('#task-repeat').click()
      await page.getByRole('option', { name: /Daily/i }).click()
      await page.locator('#task-planned').click()
      await page.getByLabel('Exact date').fill('2027-03-10')
    })
    const task = (await get('/tasks')).items[0]
    const tool = async (name, args) => JSON.parse((await rpc('tools/call', { name, arguments: args })).content[0].text)
    assert.equal((await tool('get_task', { id: task.id })).title, 'Browser Task')
    await page.reload()
    await text('Browser Task').click()
    const subtask = page.getByPlaceholder('Add a subtask...')
    await subtask.fill('Small step')
    await subtask.press('Enter')
    await text('Small step').click()
    await expect.poll(async () => (await get('/task-subtasks')).items[0]?.isCompleted).toBe(true)
    await remove('subtask', 'Small step')
    await edit('task', 'task-title', 'Revised Task', async () => {
      await expect(page.locator('#task-repeat')).toContainText('Daily')
      await page.locator('#task-repeat').click()
      await page.getByRole('option', { name: /^Weekly/i }).click()
    })
    await click('Complete task')
    await expect
      .poll(async () => (await get('/tasks')).items.find((t) => t.sourceId === task.id)?.scheduledDate)
      .toBe('2027-03-17')
    await tool('create_task', { areaId, title: 'MCP task' })
    await page.reload()
    await text('MCP task').click()
    await remove('task', 'MCP task')
    console.log('Task CRUD, recurrence and bidirectional MCP OK')
    for (const [route, open, id, kind, body, confirmDelete] of [
      ['goals', 'New Goal', 'goal-title', 'goal', undefined, 'Keep Tasks Only'],
      ['habits', 'New Habit', 'habit-name', 'habit', undefined, 'Delete Habit'],
      ['notes', 'New Note', 'note-title', 'note', 'note-content', 'Delete Note'],
      ['journal', 'New Entry', 'journal-title', 'entry', 'journal-content', 'Delete Entry'],
      ['people', 'Add Person', 'person-first', 'contact', undefined, 'Delete Contact'],
    ]) {
      const value = 'Test' + kind
      await create(route, open, id, value, body ? () => fill(body, 'Sample body') : undefined)
      if (kind === 'habit') {
        await page.locator('[title^="Double-click"]').last().dblclick()
        await expect.poll(async () => (await get('/habit-logs')).items.length).toBe(1)
      }
      await edit(kind, id, value + 'Changed')
      await remove(kind, value + 'Changed', confirmDelete)
      console.log(kind, 'CRUD OK')
    }
    await create('calendar', 'New Block', 'block-title', 'Test block')
    await edit('time block', 'block-title', 'Edited block')
    await remove('time block', 'Edited block')
    await page.goto('/mood')
    await click("Log Today's Mood")
    await fill('mood-note', 'Good day')
    await submit()
    await expect.poll(async () => (await get('/wellbeing-checkins')).items[0]?.note).toBe('Good day')
    await page.goto('/notebooks')
    await click('New Notebook')
    await page.getByPlaceholder('New notebook name...').fill('Travel')
    await submit()
    await text('Travel').waitFor()
    await click('Edit notebook')
    await page.getByPlaceholder('New notebook name...').fill('Trips')
    await submit()
    await text('Trips').waitFor()
    await remove('notebook', 'Trips', 'Delete Notebook')
    await page.goto('/journal/templates')
    await click('New Template')
    await fill('tpl-name', 'Weekly')
    await fill('tpl-prompt', 'How was the week?')
    await submit()
    await text('Weekly').waitFor()
    await edit('template', 'tpl-name', 'Monthly')
    await remove('template', 'Monthly')
    await page.goto('/integrations')
    await button('Create Access Token').first().click()
    await fill('token-name', 'Temporary')
    await submit()
    await text('Temporary').waitFor()
    await click('Revoke token')
    await click('Revoke Token')
    await expect(text('Temporary')).toHaveCount(0)
    await page.goto('/quick-note')
    await page.locator('#quick-note-editor').fill('Session A')
    await expect.poll(async () => (await get('/quick-notes')).items[0]?.content).toBe('Session A')
    console.log('Calendar, mood, notebooks, templates, token and quick note OK')
    await page.goto('/settings')
    await fill('pref-focus', '31')
    await click('Save Preferences')
    await expect.poll(async () => (await get('/user-preferences')).items[0]?.defaultFocusMinutes).toBe(31)
    await click('Add Calendar Feed')
    await page.getByPlaceholder('Calendar name (e.g., Work)').fill('QA feed')
    await page.getByPlaceholder('https://.../calendar.ics').fill('https://example.invalid/calendar.ics')
    await click('Connect Read-Only Feed')
    await text('QA feed').waitFor()
    await click('Disconnect calendar')
    await expect(text('QA feed')).toHaveCount(0)
    const second = await browser.newContext({ baseURL: url })
    const other = await second.newPage()
    other.setDefaultTimeout(5000)
    await auth(other)
    other.on('pageerror', (e) => errors.push(e.message))
    await other.goto('/quick-note')
    const draft = other.locator('#quick-note-editor')
    await expect(draft).toHaveText('Session A')
    await page.goto('/quick-note')
    const primary = page.locator('#quick-note-editor')
    await expect(primary).toHaveText('Session A')
    await context.setOffline(true)
    await primary.fill('Offline draft')
    await button('Retry save').waitFor()
    await context.setOffline(false)
    assert.equal((await get('/quick-notes', second)).items[0].content, 'Session A')
    await click('Retry save')
    await text('Saved').waitFor()
    const staleSave = other.waitForResponse(
      (r) => r.request().method() === 'PATCH' && new URL(r.url()).pathname.startsWith('/quick-notes/'),
    )
    await draft.fill('Stale update')
    assert.equal((await staleSave).status(), 409)
    await other.getByText('Conflict: copy your draft before reloading').waitFor()
    await expect(draft).toHaveText('Stale update')
    await other.reload()
    await expect(draft).toHaveText('Offline draft')
    console.log('Two sessions, offline retry, stale edit protection OK')
    await click('Promote to Note')
    await expect.poll(async () => (await get('/notes')).items[0]?.content).toBe('Offline draft')
    await page.goto('/areas')
    await remove('area', 'Main Space', 'Delete Area')
    await vaultSync(page, other)
    const sql = new DatabaseSync(db)
    try {
      sql.prepare('UPDATE session SET expiresAt = ? WHERE userId = ?').run('2000-01-01T00:00:00.000Z', user.id)
    } finally {
      sql.close()
    }
    await page.reload()
    await page.waitForURL('**/signin')
    assert((await get('/api/auth/get-session')) === null)
    assert.deepEqual(errors, [])
    console.log('Expiry and browser suite OK')
  } catch (e) {
    console.error('Browser failure', page?.url())
    throw e
  } finally {
    process.chdir(cwd)
    await browser?.close()
    await server?.close()
  }
}
