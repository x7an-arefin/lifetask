import { describe, expect, it } from 'vitest'
import { CockroachDatabase, poolConnector } from '../../src/infrastructure/database/cockroachdb.js'
import { TidbDatabase, createTidbPool } from '../../src/infrastructure/database/tidb.js'
import { PlunkEmailProvider } from '../../src/infrastructure/email/plunk.js'
import { S3CompatibleStorage } from '../../src/infrastructure/storage/s3-compatible.js'

const env = process.env

describe.skipIf(!env.TEST_COCKROACHDB_URL)('cockroachdb (live)', () => {
  it('connects, commits and rolls back', async () => {
    const database = new CockroachDatabase(poolConnector(env.TEST_COCKROACHDB_URL as string, 2))
    try {
      expect((await database.health()).state).toBe('connected')
      await database.query('CREATE TABLE IF NOT EXISTS backendforge_probe (id VARCHAR(36) PRIMARY KEY)')
      const id = crypto.randomUUID()
      await database.transaction((tx) => tx.query('INSERT INTO backendforge_probe (id) VALUES (?)', [id]))
      await database.transaction(async (tx) => {
        await tx.query('DELETE FROM backendforge_probe WHERE id = ?', [id])
        throw new Error('rollback')
      }).catch(() => undefined)
      expect((await database.query('SELECT id FROM backendforge_probe WHERE id = ?', [id])).rows).toHaveLength(1)
      await database.query('DELETE FROM backendforge_probe WHERE id = ?', [id])
    } finally {
      await database.close()
    }
  })
})

describe.skipIf(!env.TEST_TIDB_URL)('tidb (live)', () => {
  it('connects and runs a transaction', async () => {
    const database = new TidbDatabase(createTidbPool(env.TEST_TIDB_URL as string, 2))
    try {
      expect((await database.health()).state).toBe('connected')
      expect(await database.transaction(async (tx) => (await tx.query('SELECT 1 AS ok')).rows.length)).toBe(1)
    } finally {
      await database.close()
    }
  })
})

describe.skipIf(!env.TEST_PLUNK_API_KEY || !env.TEST_PLUNK_FROM || !env.TEST_PLUNK_TO)('plunk (live)', () => {
  it('accepts a message and reports it as queued, not delivered', async () => {
    const provider = new PlunkEmailProvider({ apiKey: env.TEST_PLUNK_API_KEY as string, apiUrl: env.TEST_PLUNK_API_URL ?? 'https://next-api.useplunk.com' })
    const accepted = await provider.send(
      { to: env.TEST_PLUNK_TO as string, from: env.TEST_PLUNK_FROM as string, subject: 'BackendForge integration probe', html: '<p>Integration probe</p>' },
      { idempotencyKey: `probe-${crypto.randomUUID()}` }
    )
    expect(accepted.providerMessageId).toBeTruthy()
    expect(['queued', 'sent']).toContain(accepted.providerStatus)
  })
})

describe.skipIf(!env.TEST_S3_ENDPOINT || !env.TEST_S3_BUCKET || !env.TEST_S3_ACCESS_KEY_ID || !env.TEST_S3_SECRET_ACCESS_KEY)('s3 compatible storage (live)', () => {
  it('uploads, reads, presigns and deletes an object', async () => {
    const storage = new S3CompatibleStorage({
      name: 'b2',
      endpoint: env.TEST_S3_ENDPOINT as string,
      bucket: env.TEST_S3_BUCKET as string,
      region: env.TEST_S3_REGION ?? 'us-east-1',
      accessKeyId: env.TEST_S3_ACCESS_KEY_ID as string,
      secretAccessKey: env.TEST_S3_SECRET_ACCESS_KEY as string
    })
    const key = `backendforge-probe/${crypto.randomUUID()}.txt`
    const body = new TextEncoder().encode('probe')
    await storage.upload({ key, body, contentType: 'text/plain' })
    expect(await storage.exists(key)).toBe(true)
    expect(new TextDecoder().decode((await storage.download(key)) ?? new Uint8Array())).toBe('probe')
    const response = await fetch(await storage.presignDownload({ key, expiresInSeconds: 60 }))
    expect(response.status).toBe(200)
    await storage.delete(key)
    expect(await storage.exists(key)).toBe(false)
  })
})
