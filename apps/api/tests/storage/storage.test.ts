import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { R2BucketLike, R2ObjectBodyLike, R2ObjectLike } from '../../src/core/runtime/bindings.js'
import { assertStorageKey, generateStorageKey, validateUpload } from '../../src/core/storage/upload-policy.js'
import { LocalStorage, verifyLocalSignature } from '../../src/infrastructure/storage/local.js'
import { R2BindingStorage } from '../../src/infrastructure/storage/r2-binding.js'
import { S3CompatibleStorage } from '../../src/infrastructure/storage/s3-compatible.js'

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1])
const policy = { maxBytes: 64, allowedMime: ['image/png', 'text/plain', 'application/pdf'] }

describe('upload policy', () => {
  it('accepts content whose signature matches the declared type', () => {
    expect(validateUpload(png, 'image/png', policy)).toEqual({ contentType: 'image/png', extension: 'png', size: 12 })
    expect(validateUpload(new TextEncoder().encode('hello'), 'text/plain; charset=utf-8', policy).extension).toBe('txt')
  })

  it('rejects disallowed, mismatched, empty and oversized uploads', () => {
    expect(() => validateUpload(png, 'image/jpeg', policy)).toThrowError(/not allowed/)
    expect(() => validateUpload(new TextEncoder().encode('<script>'), 'image/png', policy)).toThrowError(/does not match/)
    expect(() => validateUpload(png, 'application/pdf', policy)).toThrowError(/does not match/)
    expect(() => validateUpload(new Uint8Array([0, 1, 2]), 'text/plain', policy)).toThrowError(/does not match/)
    expect(() => validateUpload(new Uint8Array(), 'image/png', policy)).toThrowError(/empty/)
    expect(() => validateUpload(new Uint8Array(65), 'image/png', policy)).toThrowError(/exceeds/)
  })

  it('generates server-side keys and refuses unsafe keys', () => {
    expect(generateStorageKey('user/../1', 'abc', 'png')).toBe('user____1/abc.png')
    for (const key of ['../etc/passwd', '/absolute', 'a/../b', 'a//b', 'single', 'a/b c']) {
      expect(() => assertStorageKey(key)).toThrowError(/Invalid storage key/)
    }
  })
})

describe('local storage', () => {
  let directory: string
  let storage: LocalStorage
  let now = 1_800_000_000_000

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'local-storage-'))
    now = 1_800_000_000_000
    storage = new LocalStorage({ directory, publicBaseUrl: 'http://localhost:3000', signingSecret: 'local-signing-secret-local-signing', now: () => now })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('round-trips objects with metadata', async () => {
    const stored = await storage.upload({ key: 'alice/one.png', body: png, contentType: 'image/png' })
    expect(stored).toMatchObject({ key: 'alice/one.png', size: 12, contentType: 'image/png' })
    expect(await storage.exists('alice/one.png')).toBe(true)
    expect(await storage.metadata('alice/one.png')).toMatchObject({ size: 12, contentType: 'image/png' })
    expect(Array.from((await storage.download('alice/one.png')) ?? [])).toEqual(Array.from(png))
    await storage.delete('alice/one.png')
    expect(await storage.exists('alice/one.png')).toBe(false)
    expect(await storage.download('alice/one.png')).toBeNull()
    expect(await storage.metadata('alice/one.png')).toBeNull()
  })

  it('issues signed URLs that expire and cannot be forged', async () => {
    await storage.upload({ key: 'alice/one.png', body: png, contentType: 'image/png' })
    const url = new URL(await storage.presignDownload({ key: 'alice/one.png', expiresInSeconds: 60 }))
    const request = { key: url.searchParams.get('key') as string, expires: Number(url.searchParams.get('expires')), signature: url.searchParams.get('signature') as string }
    expect(url.pathname).toBe('/files/local/object')
    expect(await storage.readSigned(request)).not.toBeNull()
    expect(await storage.readSigned({ ...request, key: 'alice/two.png' })).toBeNull()
    expect(await storage.readSigned({ ...request, expires: request.expires + 1 })).toBeNull()
    expect(await verifyLocalSignature('local-signing-secret-local-signing', 'PUT', request.key, request.expires, request.signature, now)).toBe(false)
    now += 61_000
    expect(await storage.readSigned(request)).toBeNull()
  })

  it('refuses keys that escape the storage root', async () => {
    await expect(storage.upload({ key: '../outside/x.png', body: png, contentType: 'image/png' })).rejects.toThrowError(/Invalid storage key/)
  })
})

describe('s3 compatible storage', () => {
  const requests: Request[] = []
  const responses: Response[] = []
  const storage = new S3CompatibleStorage({
    name: 'b2',
    endpoint: 'https://s3.us-west-004.backblazeb2.com',
    bucket: 'private-bucket',
    region: 'us-west-004',
    accessKeyId: 'key-id',
    secretAccessKey: 'application-key',
    fetch: async (input) => {
      requests.push(input as Request)
      return responses.shift() ?? new Response(null, { status: 200 })
    }
  })

  beforeEach(() => {
    requests.length = 0
    responses.length = 0
  })

  it('signs uploads with SigV4 against the path-style bucket URL', async () => {
    responses.push(new Response(null, { status: 200, headers: { etag: '"abc"' } }))
    const stored = await storage.upload({ key: 'alice/one.png', body: png, contentType: 'image/png' })
    expect(stored).toEqual({ key: 'alice/one.png', size: 12, contentType: 'image/png', etag: '"abc"' })
    const request = requests[0] as Request
    expect(request.method).toBe('PUT')
    expect(request.url).toBe('https://s3.us-west-004.backblazeb2.com/private-bucket/alice/one.png')
    expect(request.headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256 Credential=key-id\/\d{8}\/us-west-004\/s3\/aws4_request/)
    expect(request.headers.get('authorization')).not.toContain('application-key')
  })

  it('maps missing objects to null and provider failures to dependency errors', async () => {
    responses.push(new Response(null, { status: 404 }), new Response(null, { status: 404 }), new Response(null, { status: 500 }))
    expect(await storage.download('alice/missing.png')).toBeNull()
    expect(await storage.exists('alice/missing.png')).toBe(false)
    await expect(storage.download('alice/one.png')).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' })
  })

  it('creates presigned URLs locally without calling the provider', async () => {
    const url = new URL(await storage.presignDownload({ key: 'alice/one.png', expiresInSeconds: 300 }))
    expect(requests).toHaveLength(0)
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300')
    expect(url.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256')
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[a-f0-9]{64}$/)
    expect(url.toString()).not.toContain('application-key')
    const upload = new URL(await storage.presignUpload({ key: 'alice/two.png', expiresInSeconds: 60, contentType: 'image/png' }))
    expect(upload.searchParams.get('X-Amz-SignedHeaders')).toContain('content-type')
  })

  it('reports bucket reachability states', async () => {
    responses.push(new Response(null, { status: 200 }), new Response(null, { status: 403 }), new Response(null, { status: 503 }))
    expect((await storage.health()).state).toBe('ready')
    expect((await storage.health()).state).toBe('misconfigured')
    expect((await storage.health()).state).toBe('unavailable')
  })
})

describe('r2 binding storage', () => {
  const objects = new Map<string, { bytes: Uint8Array; contentType: string }>()
  const describeObject = (key: string): R2ObjectLike => {
    const entry = objects.get(key) as { bytes: Uint8Array; contentType: string }
    return { key, size: entry.bytes.byteLength, etag: 'etag', httpMetadata: { contentType: entry.contentType } }
  }
  const bucket: R2BucketLike = {
    async put(key, value, options) {
      objects.set(key, { bytes: new Uint8Array(value as Uint8Array), contentType: options?.httpMetadata?.contentType ?? '' })
      return describeObject(key)
    },
    async get(key): Promise<R2ObjectBodyLike | null> {
      const entry = objects.get(key)
      return entry ? { ...describeObject(key), arrayBuffer: async () => entry.bytes.slice().buffer } : null
    },
    async head(key) {
      return objects.has(key) ? describeObject(key) : null
    },
    async delete(key) {
      objects.delete(key)
    }
  }

  it('stores and reads through the binding and is honest about presigning', async () => {
    const storage = new R2BindingStorage(bucket, null)
    await storage.upload({ key: 'alice/one.png', body: png, contentType: 'image/png' })
    expect(await storage.metadata('alice/one.png')).toMatchObject({ size: 12, contentType: 'image/png' })
    expect((await storage.download('alice/one.png'))?.byteLength).toBe(12)
    await expect(Promise.resolve().then(() => storage.presignDownload({ key: 'alice/one.png', expiresInSeconds: 60 }))).rejects.toMatchObject({ code: 'NOT_SUPPORTED' })
    await storage.delete('alice/one.png')
    expect(await storage.exists('alice/one.png')).toBe(false)
  })
})
