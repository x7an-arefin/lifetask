import { chromium, firefox, webkit, expect } from '@playwright/test'
import { DatabaseSync, backup } from 'node:sqlite'
import { join } from 'node:path'
import assert from 'node:assert/strict'

// Exercise the actual Svelte vault. No application code or browser storage is injected.
export async function vaultUI({ url, db, dir, restore }) {
  const engine = process.env.BROWSER_ENGINE ?? 'chromium'
  const browser = { chromium, firefox, webkit }[engine]
  const mobile = process.argv.includes('--mobile')
  let context,
    page,
    leaked = false
  const marker = 'Private-' + crypto.randomUUID(),
    password = crypto.randomUUID(),
    newPassword = crypto.randomUUID()
  const email = 'vault@example.com',
    login = crypto.randomUUID()
  const sensitive = [marker, password, newPassword]
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const pass = (value) => page.getByLabel('Vault passphrase', { exact: true }).fill(value)
  async function start() {
    context = await browser.launchPersistentContext(join(dir, 'profile'), {
      baseURL: url,
      executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 860 },
      hasTouch: mobile,
      isMobile: mobile && engine !== 'firefox',
    })
    context.setDefaultTimeout(9000)
    context.on('request', (r) => {
      if (
        sensitive.some((s) =>
          [r.url(), r.postData() ?? ''].some(
            (value) => value.includes(s) || value.includes(encodeURIComponent(s)),
          ),
        )
      )
        leaked = true
    })
    page = context.pages()[0] ?? (await context.newPage())
  }
  async function generate(passphrase) {
    await pass(passphrase)
    await page.getByLabel('Confirm passphrase').fill(passphrase)
    await click('Generate recovery key')
    const code = await page.locator('code').innerText()
    sensitive.push(code)
    await page.getByLabel('I saved the recovery key').check()
    return code
  }
  async function unlock(value) {
    await pass(value)
    await click('Unlock')
    await button('New Note').waitFor()
  }
  try {
    await start()
    await page.goto('/signin')
    await click('Create an account')
    await page.getByLabel('Your name').fill('Test')
    await page.getByLabel('Email address').fill(email)
    await page.getByLabel('Password').fill(login)
    await click('Create account')
    await page.waitForURL('**/tasks')
    await page.goto('/settings')
    const legacy = 'Legacy-' + crypto.randomUUID()
    const group = await context.request.post(url + '/habit-groups', {
      data: { name: legacy, isCollapsed: false, sortOrder: 0, isEncrypted: false },
    })
    assert.equal(group.status(), 201)
    const original = (await group.json()).data
    sensitive.push(legacy)
    await click('Set up vault')
    const recovery = await generate(password)
    await click('Enable vault')
    await button('Lock vault').waitFor()
    await click('Scan existing records')
    await page.getByText('1 records eligible.', { exact: false }).waitFor()
    page.once('dialog', (dialog) => dialog.accept())
    await click('Encrypt existing records')
    await page.getByText('1 records encrypted and verified.', { exact: false }).waitFor()
    await click('Scan existing records')
    await page.getByText('0 records eligible.', { exact: false }).waitFor()
    const itemUrl = url + '/habit-groups/' + original.id
    const migrated = (await (await context.request.get(itemUrl)).json()).data
    assert(migrated.name.startsWith('lt:v1:'))
    const writes = await Promise.all(
      [1, 2].map((sortOrder) =>
        context.request.patch(itemUrl, {
          headers: { 'x-lifetask-version': String(migrated.updatedAt) },
          data: { sortOrder },
        }),
      ),
    )
    assert.deepEqual(writes.map((r) => r.status()).sort(), [200, 409])
    assert.equal(
      (
        await context.request.delete(itemUrl, {
          headers: { 'x-lifetask-version': String(original.updatedAt) },
        })
      ).status(),
      409,
    )
    await page.goto('/notes')
    await pass('incorrect')
    await click('Unlock')
    await page.getByText(/Unable to open vault/).waitFor()
    await unlock(password)
    // Real forms across distinct resource models; keep the marker out of all HTTP bodies.
    if (!mobile) {
      for (const [route, action, input, body] of [
        ['areas', 'New Area', 'area-name'],
        ['goals', 'New Goal', 'goal-title'],
        ['tasks', 'New Task', 'task-title'],
        ['habits', 'New Habit', 'habit-name'],
        ['journal', 'New Entry', 'journal-title', 'journal-content'],
        ['people', 'Add Person', 'person-first'],
        ['calendar', 'New Block', 'block-title'],
      ]) {
        await page.goto('/' + route)
        await pass(password)
        await click('Unlock')
        await click(action)
        await page.fill('#' + input, marker + route)
        if (body) await page.fill('#' + body, marker)
        await page.locator('form button[type=submit]:visible').last().click()
        await page
          .getByText(marker + route, { exact: true })
          .first()
          .waitFor()
      }
      await page.goto('/notes')
      await unlock(password)
    }
    const title = marker + ' title'
    await click('New Note')
    await page.fill('#note-title', title)
    await page.fill('#note-tags', marker)
    await page.fill('#note-content', marker + ' content')
    await click('Create Note')
    await page.getByText(title, { exact: true }).first().waitFor()
    await click('Lock')
    await expect(page.getByText(title, { exact: true })).toHaveCount(0)
    await click('Use recovery key')
    await page.getByLabel('Recovery key', { exact: true }).fill(recovery)
    await generate(newPassword)
    await click('Reset passphrase')
    await page.getByText(title, { exact: true }).first().waitFor()
    await click('Edit note')
    await context.setOffline(true)
    await page.fill('#note-title', marker + ' changed')
    await click('Save Note')
    await button('Pending changes (1)').waitFor()
    assert(!(await page.evaluate((m) => JSON.stringify(localStorage).includes(m), marker)))
    // A different session changes the record while the first device is offline.
    await context.setOffline(false)
    const row = (await (await context.request.get(url + '/notes')).json()).data.items[0]
    const edited = await context.request.patch(url + '/notes/' + row.id, { data: { isPinned: true } })
    assert.equal(edited.status(), 200)
    await context.close()
    await start()
    await page.goto('/notes')
    if (page.url().endsWith('/signin')) {
      await page.getByLabel('Email address').fill(email)
      await page.getByLabel('Password').fill(login)
      await click('Sign in')
      await page.waitForURL('**/tasks')
      await page.goto('/notes')
    }
    await unlock(newPassword)
    await click('Pending changes (1)')
    await page.getByRole('button', { name: /PATCH notes/ }).click()
    await page.getByText(/Possible conflict/).waitFor()
    await click('Apply local change')
    await unlock(newPassword)
    await page
      .getByText(marker + ' changed', { exact: true })
      .first()
      .waitFor()
    await expect(button('Pending changes (1)')).toHaveCount(0)
    assert(!leaked, 'Plaintext marker found in outbound traffic')
    const source = new DatabaseSync(db, { readOnly: true }),
      destination = join(dir, 'restored.sqlite')
    try {
      await backup(source, destination)
    } finally {
      source.close()
    }
    const copy = new DatabaseSync(destination)
    try {
      assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
      const rows = copy.prepare('SELECT * FROM notes').all(),
        vaults = copy.prepare('SELECT * FROM user_vaults').all()
      assert.equal(rows.length, 1)
      assert.equal(vaults.length, 1)
      assert.equal(rows[0].is_encrypted, 1)
      assert(['content', 'tags_json', 'title'].every((k) => rows[0][k].startsWith('lt:v1:')))
      if (!mobile)
        for (const [table, column] of Object.entries({
          areas: 'name',
          goals: 'title',
          tasks: 'title',
          habits: 'name',
          journal_entries: 'title',
          contacts: 'first_name',
          time_blocks: 'title',
        })) {
          const data = copy.prepare(`SELECT * FROM ${table}`).all()
          assert(
            data.length > 0 &&
              data.every(
                (record) => record[column].startsWith('lt:v1:') && !JSON.stringify(record).includes(marker),
              ),
            table,
          )
        }
      for (const value of sensitive)
        assert(!JSON.stringify([rows, vaults]).includes(value), 'Sensitive value in database')
    } finally {
      copy.close()
    }
    await restore(destination)
    await page.reload()
    await unlock(newPassword)
    await page
      .getByText(marker + ' changed', { exact: true })
      .first()
      .waitFor()
    console.log(
      engine,
      mobile ? 'mobile' : 'desktop',
      'vault setup/lock/recovery, restart, queued edit, wire and restored SQL checks OK',
    )
  } finally {
    await context?.close()
  }
}
