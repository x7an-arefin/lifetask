import assert from 'node:assert/strict'

// Protocol fixture, not a production vault UI or a proposed on-disk format.
// Only ciphertext, public key, salt and IVs leave the two browser contexts.
export async function vaultSync(first, second) {
  const passphrase = crypto.randomUUID(),
    recovery = crypto.randomUUID()
  async function exercise({ action, secret, kit }) {
    const { subtle } = crypto
    const bytes = (s) => new TextEncoder().encode(s)
    const encode = (b) => btoa(String.fromCharCode(...new Uint8Array(b)))
    const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
    const random = (n) => crypto.getRandomValues(new Uint8Array(n))
    async function request(path, data) {
      const r = await fetch(
        path,
        data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : {},
      )
      if (!r.ok) throw Error(`${path}: ${r.status}`)
      return (await r.json()).data
    }
    const creating = action === 'create'
    const row = creating ? null : (await request('/user-vaults')).items[0]
    const salt = creating ? random(16) : decode(row.kdfSalt)
    const material = await subtle.importKey('raw', bytes(secret), 'PBKDF2', false, ['deriveKey'])
    const key = await subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    )
    // The recovery secret wraps a separate copy of the same private key.
    const backupKey = creating
      ? await subtle.deriveKey(
          { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
          await subtle.importKey('raw', bytes(kit), 'PBKDF2', false, ['deriveKey']),
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt'],
        )
      : null
    const dataKey = async (raw) =>
      subtle.importKey('raw', await subtle.digest('SHA-256', raw), 'AES-GCM', false, ['encrypt', 'decrypt'])
    const deviceKey = creating ? 'first' : 'second'
    if (creating || action === 'unlock')
      await request('/sync-devices', {
        deviceKey,
        deviceName: deviceKey,
        platform: 'web',
        lastSeenAt: Date.now(),
        lastSyncVersion: 0,
        isRevoked: false,
      })
    if (creating) {
      const pair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey'])
      const privateBytes = await subtle.exportKey('pkcs8', pair.privateKey)
      const publicKey = encode(await subtle.exportKey('raw', pair.publicKey))
      const iv = random(12),
        backupIv = random(12)
      const wrap = async (nonce, wrappingKey) =>
        encode(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, wrappingKey, privateBytes))
      const encryptedPrivateKey = JSON.stringify({
        primary: await wrap(iv, key),
        backup: await wrap(backupIv, backupKey),
        backupIv: encode(backupIv),
      })
      await request('/user-vaults', {
        algorithm: 'P-256/AES-GCM',
        kdfAlgorithm: 'PBKDF2-SHA256',
        kdfSalt: encode(salt),
        publicKey,
        encryptedPrivateKey,
        encryptedPrivateKeyNonce: encode(iv),
        keyVersion: 1,
        recoveryKitConfigured: true,
      })
      const deltaIv = random(12)
      const encryptedDelta = encode(
        await subtle.encrypt(
          { name: 'AES-GCM', iv: deltaIv },
          await dataKey(privateBytes),
          bytes('Cross-session change'),
        ),
      )
      const pushed = await request('/workspace-sync/push', {
        deviceKey,
        changes: [
          {
            entityType: 'note',
            entityId: crypto.randomUUID(),
            operation: 'upsert',
            encryptedDelta,
            encryptionNonce: encode(deltaIv),
          },
        ],
      })
      const own = await request('/workspace-sync/pull?sinceVersion=0&excludeDeviceKey=first')
      return pushed.acceptedCount === 1 && own.changes.length === 0
    }
    const backup = action === 'recover'
    const wrapped = JSON.parse(row.encryptedPrivateKey)
    const iv = decode(backup ? wrapped.backupIv : row.encryptedPrivateKeyNonce)
    let privateBytes
    try {
      privateBytes = await subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        decode(backup ? wrapped.backup : wrapped.primary),
      )
    } catch (e) {
      if (action === 'wrong' && e.name === 'OperationError') return 'rejected'
      throw e
    }
    const privateKey = await subtle.importKey('pkcs8', privateBytes, { name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveKey',
    ])
    const { x, y } = await subtle.exportKey('jwk', privateKey)
    const pub = await subtle.importKey('raw', decode(row.publicKey), { name: 'ECDH', namedCurve: 'P-256' }, true, [])
    const expected = await subtle.exportKey('jwk', pub)
    if (x !== expected.x || y !== expected.y) throw Error('Recovered key mismatch')
    const { changes } = await request('/workspace-sync/pull?sinceVersion=0&excludeDeviceKey=second')
    const change = changes[0]
    const delta = await subtle.decrypt(
      { name: 'AES-GCM', iv: decode(change.encryptionNonce) },
      await dataKey(privateBytes),
      decode(change.encryptedDelta),
    )
    return new TextDecoder().decode(delta)
  }
  assert.equal(await first.evaluate(exercise, { action: 'create', secret: passphrase, kit: recovery }), true)
  assert.equal(await second.evaluate(exercise, { action: 'wrong', secret: crypto.randomUUID() }), 'rejected')
  for (const action of ['unlock', 'recover'])
    assert.equal(
      await second.evaluate(exercise, { action, secret: action === 'unlock' ? passphrase : recovery }),
      'Cross-session change',
    )
  console.log('WebCrypto vault API: wrong password rejected, unlock, recovery and encrypted sync OK')
}
