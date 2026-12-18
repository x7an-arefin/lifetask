// A versioned symmetric vault. Neither the password nor the recovery key is persisted.
export const algorithm = 'lifetask-aes-gcm-v1';
const kdf = 'PBKDF2-SHA256-600000';
const utf8 = new TextEncoder();
const text = new TextDecoder('utf-8', { fatal: true });
const random = (size: number) => crypto.getRandomValues(new Uint8Array(size));
function encode(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const recoveryCode = () => encode(random(32));
const aes = (bytes: Uint8Array<ArrayBuffer>) =>
  crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function derive(password: string, salt: string) {
  const base = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: decode(salt), hash: 'SHA-256', iterations: 600000 },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}
export async function seal(key: CryptoKey, value: string, context: string) {
  const iv = random(12);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: utf8.encode(context) },
    key,
    utf8.encode(value)
  );
  return `${encode(iv)}.${encode(new Uint8Array(cipher))}`;
}
export async function open(key: CryptoKey, value: string, context: string) {
  const [iv, body, ...extra] = value.split('.');
  if (!iv || !body || extra.length) throw Error('Invalid envelope');
  return text.decode(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(iv), additionalData: utf8.encode(context) },
      key,
      decode(body)
    )
  );
}
export interface VaultRecord {
  updatedAt: number;
  id: string;
  ownerId: string;
  publicKey: string;
  algorithm: string;
  kdfAlgorithm: string;
  kdfSalt: string;
  encryptedPrivateKey: string;
}
const domain = (owner: string, id: string) => JSON.stringify([algorithm, owner, id]);
// The publicKey column stores a random, non-secret key identifier, not key material.
export async function prepare(
  owner: string,
  password: string,
  recovery: string,
  previous?: VaultRecord,
  oldRecovery?: string
) {
  if (password.length < 14) throw Error('Passphrase too short');
  const publicKey = previous?.publicKey ?? crypto.randomUUID();
  const context = domain(owner, publicKey);
  const raw = previous ? await unwrap(owner, previous, oldRecovery ?? '', true) : encode(random(32));
  const kdfSalt = encode(random(16));
  const primary = await seal(await derive(password, kdfSalt), raw, context + ':password');
  const backup = await seal(await aes(decode(recovery)), raw, context + ':recovery');
  return {
    algorithm,
    kdfAlgorithm: kdf,
    kdfSalt,
    publicKey,
    encryptedPrivateKey: JSON.stringify({ primary, backup }),
    encryptedPrivateKeyNonce: primary.split('.')[0],
    recoveryKitConfigured: true,
    keyVersion: 1
  };
}
async function unwrap(owner: string, row: VaultRecord, secret: string, recover: boolean) {
  if (row.ownerId !== owner || row.algorithm !== algorithm || row.kdfAlgorithm !== kdf)
    throw Error('Unsupported vault');
  const { primary, backup } = JSON.parse(row.encryptedPrivateKey);
  const context = domain(owner, row.publicKey);
  return recover
    ? open(await aes(decode(secret.trim())), backup, context + ':recovery')
    : open(await derive(secret, row.kdfSalt), primary, context + ':password');
}
export async function unlock(owner: string, row: VaultRecord, password: string) {
  return aes(decode(await unwrap(owner, row, password, false)));
}
