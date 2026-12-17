import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }

describe('workspace-sync lifecycle', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires authentication on all workspace endpoints', async () => {
    expect((await app.send('GET', '/workspace-sync/overview')).status).toBe(401)
    expect((await app.send('GET', '/workspace-sync/search?q=hi')).status).toBe(401)
    expect((await app.send('GET', '/workspace-sync/pull')).status).toBe(401)
    expect((await app.send('GET', '/workspace-sync/export')).status).toBe(401)
    expect((await app.send('POST', '/workspace-sync/vault/reset', { confirm: 'WIPE_ENCRYPTED_VAULT' })).status).toBe(401)
  })

  it('pushes and pulls monotonic encrypted deltas with device exclusion and isolation', async () => {
    const dev = await app.send(
      'POST',
      '/sync-devices',
      { deviceKey: 'laptop-1', deviceName: 'Laptop', platform: 'macos', appVersion: '1.0.0', lastSyncVersion: 0, lastSeenAt: 0, isRevoked: false },
      alice
    )
    expect(dev.status).toBe(201)

    const push = await app.send(
      'POST',
      '/workspace-sync/push',
      {
        deviceKey: 'laptop-1',
        changes: [
          { entityType: 'task', entityId: 't1', operation: 'upsert', encryptedDelta: 'c1', encryptionNonce: 'n1' },
          { entityType: 'note', entityId: 'n1', operation: 'delete', encryptedDelta: 'c2', encryptionNonce: 'n2' }
        ]
      },
      alice
    )
    expect(push.status).toBe(201)
    expect(push.body.data.acceptedCount).toBe(2)
    expect(push.body.data.latestVersion).toBe(2)

    const pullAll = await app.send('GET', '/workspace-sync/pull?sinceVersion=0', undefined, alice)
    expect(pullAll.status).toBe(200)
    expect(pullAll.body.data.changes).toHaveLength(2)
    expect(pullAll.body.data.changes[1].isTombstone).toBe(true)

    const pullExcluded = await app.send('GET', '/workspace-sync/pull?sinceVersion=0&excludeDeviceKey=laptop-1', undefined, alice)
    expect(pullExcluded.body.data.changes).toHaveLength(0)

    const bobPull = await app.send('GET', '/workspace-sync/pull?sinceVersion=0', undefined, bob)
    expect(bobPull.body.data.changes).toHaveLength(0)
  })

  it('computes overview badges, searches only unencrypted owned rows, exports redacted archive, and resets vault', async () => {
    const area = await app.send(
      'POST',
      '/areas',
      { name: 'Personal', icon: 'home', color: 'green', workflow: 'now_later', defaultSection: 'now', wipLimit: 5, showBadgeCount: true, isInbox: false, isArchived: false, sortOrder: 0, isEncrypted: false },
      alice
    )
    await app.send(
      'POST',
      '/tasks',
      { areaId: area.body.data.id, title: 'Buy 100% cocoa', extractedLinksJson: '[]', status: 'now', isImportant: false, isUrgent: false, priority: 0, agedFromAt: 1, progressPercent: 0, justCameUp: true, isPinned: false, isCompleted: false, source: 'manual', sortOrder: 0, isEncrypted: false },
      alice
    )
    await app.send(
      'POST',
      '/tasks',
      { areaId: area.body.data.id, title: 'Buy cocoa secret', extractedLinksJson: '[]', status: 'now', isImportant: false, isUrgent: false, priority: 0, agedFromAt: 1, progressPercent: 0, justCameUp: false, isPinned: false, isCompleted: false, source: 'manual', sortOrder: 1, isEncrypted: true, encryptionNonce: 'nx' },
      alice
    )
    await app.send(
      'POST',
      '/user-vaults',
      { algorithm: 'nacl-box', kdfAlgorithm: 'argon2id', kdfSalt: 'salt', publicKey: 'pub-1', encryptedPrivateKey: 'secret-priv', encryptedPrivateKeyNonce: 'priv-nonce', recoveryKitConfigured: true, keyVersion: 1 },
      alice
    )

    const overview = await app.send('GET', '/workspace-sync/overview?today=2027-01-15', undefined, alice)
    expect(overview.status).toBe(200)
    expect(overview.body.data).toMatchObject({ justCameUpTasksCount: 1, vaultConfigured: true })

    const search = await app.send('GET', '/workspace-sync/search?q=100%25%20cocoa', undefined, alice)
    expect(search.status).toBe(200)
    expect(search.body.data.tasks).toHaveLength(1)
    expect(search.body.data.tasks[0].title).toBe('Buy 100% cocoa')

    const exp = await app.send('GET', '/workspace-sync/export', undefined, alice)
    expect(exp.status).toBe(200)
    const expText = JSON.stringify(exp.body.data)
    expect(expText).not.toContain('secret-priv')
    expect(expText).not.toContain('priv-nonce')

    const badReset = await app.send('POST', '/workspace-sync/vault/reset', { confirm: 'NOPE' }, alice)
    expect(badReset.status).toBe(400)

    const reset = await app.send('POST', '/workspace-sync/vault/reset', { confirm: 'WIPE_ENCRYPTED_VAULT' }, alice)
    expect(reset.status).toBe(200)
    const afterOverview = await app.send('GET', '/workspace-sync/overview', undefined, alice)
    expect(afterOverview.body.data.vaultConfigured).toBe(false)
    expect(afterOverview.body.data.justCameUpTasksCount).toBe(0)
  })
})
