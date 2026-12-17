import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { StorageProvider } from '../../src/core/ports/storage.js'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice' }
const bob = { 'x-mock-user': 'bob' }
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])
const upload = (app: TestApp, headers: Record<string, string> = alice, bytes: Uint8Array = png, type = 'image/png') =>
  app.sendBytes('POST', '/files', bytes, { 'content-type': type, 'x-filename': 'avatar.png', ...headers })

describe('files feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ env: { STORAGE_MAX_BYTES: '1024' } })
  })

  afterEach(async () => {
    await app.close()
  })

  it('stores an upload after commit under a server-generated key', async () => {
    const created = await upload(app)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject({ filename: 'avatar.png', contentType: 'image/png', sizeBytes: 12, status: 'stored' })
    const id = created.body.data.id as string
    const row = await app.infrastructure.database.query<{ storage_key: string; status: string }>('SELECT storage_key, status FROM files WHERE id = ?', [id])
    expect(row.rows[0]).toEqual({ storage_key: `alice/${id}.png`, status: 'stored' })
    expect(await app.infrastructure.storage.exists(`alice/${id}.png`)).toBe(true)
    expect(JSON.stringify(created.body)).not.toContain('storage_key')
  })

  it('serves content and signed links only to the owner', async () => {
    const id = (await upload(app)).body.data.id as string
    const content = await app.send('GET', `/files/${id}/content`, undefined, alice)
    expect(content.status).toBe(200)
    expect(content.headers.get('content-type')).toBe('image/png')
    expect(content.headers.get('x-content-type-options')).toBe('nosniff')
    expect(new Uint8Array(await content.raw.arrayBuffer())).toEqual(png)

    expect((await app.send('GET', `/files/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('GET', `/files/${id}/content`, undefined, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/files/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('GET', `/files/${id}`)).status).toBe(401)

    const link = await app.send('GET', `/files/${id}/download-url`, undefined, alice)
    expect(link.body.data.expiresInSeconds).toBe(300)
    const signed = new URL(link.body.data.url as string)
    const fetched = await app.send('GET', `${signed.pathname}${signed.search}`)
    expect(fetched.status).toBe(200)
    signed.searchParams.set('signature', 'a'.repeat(64))
    expect((await app.send('GET', `${signed.pathname}${signed.search}`)).status).toBe(403)
  })

  it('rejects wrong types, forged signatures and oversized bodies before any write', async () => {
    expect((await upload(app, alice, new TextEncoder().encode('MZ executable'), 'image/png')).status).toBe(415)
    expect((await upload(app, alice, png, 'application/x-msdownload')).status).toBe(415)
    expect((await upload(app, alice, new Uint8Array(4096).fill(0x41), 'text/plain')).status).toBe(413)
    expect((await app.sendBytes('POST', '/files', png, { 'content-type': 'image/png', 'x-filename': '../../etc/passwd', ...alice })).status).toBe(400)
    const rows = await app.infrastructure.database.query('SELECT id FROM files')
    expect(rows.rows).toHaveLength(0)
  })

  it('deletes the object after the row change commits', async () => {
    const id = (await upload(app)).body.data.id as string
    const removed = await app.send('DELETE', `/files/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    expect(await app.infrastructure.storage.exists(`alice/${id}.png`)).toBe(false)
    expect((await app.infrastructure.database.query('SELECT id FROM files')).rows).toHaveLength(0)
  })
})

describe('files feature with a failing storage provider', () => {
  it('reports the failure honestly and records the failed state', async () => {
    const app = await createTestApp()
    const storage = app.infrastructure.storage
    const failing = Object.create(storage) as StorageProvider
    failing.upload = async () => Promise.reject(new Error('bucket offline'))
    const broken = await createTestApp({ overrides: { storage: failing } })
    try {
      const response = await upload(broken)
      expect(response.status).toBe(502)
      expect(response.body.error).toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE', retryable: true })
      expect(JSON.stringify(response.body)).not.toContain('bucket offline')
      const rows = await broken.infrastructure.database.query<{ status: string }>('SELECT status FROM files')
      expect(rows.rows).toEqual([{ status: 'failed' }])
    } finally {
      await broken.close()
      await app.close()
    }
  })
})
