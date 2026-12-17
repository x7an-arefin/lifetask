const encoder = new TextEncoder()
const pbkdf2Prefix = 'pbkdf2-sha256'
const pbkdf2Iterations = 100_000
const pbkdf2SaltBytes = 16
const pbkdf2KeyBits = 256
const hexPattern = /^[0-9a-f]+$/i

async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
}

export async function timingSafeEqualText(left: string, right: string): Promise<boolean> {
  const [a, b] = await Promise.all([digest(left), digest(right)])
  let diff = left.length === right.length ? 0 : 1
  for (let index = 0; index < a.length; index += 1) {
    diff |= (a[index] ?? 0) ^ (b[index] ?? 0)
  }
  return diff === 0
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0 || !hexPattern.test(hex)) return null
  const bytes = new Uint8Array(hex.length / 2)
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16)
  }
  return bytes
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message))
  return toHex(new Uint8Array(signature))
}

export async function sha256Hex(message: string): Promise<string> {
  return toHex(await digest(message))
}

export async function hashPasswordPbkdf2(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(pbkdf2SaltBytes))
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: pbkdf2Iterations, hash: 'SHA-256' }, key, pbkdf2KeyBits)
  return `${pbkdf2Prefix}$${pbkdf2Iterations}$${toHex(salt)}$${toHex(new Uint8Array(bits))}`
}

export function isPbkdf2Hash(stored: string): boolean {
  return stored.startsWith(`${pbkdf2Prefix}$`)
}

export async function verifyPasswordPbkdf2(stored: string, password: string): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 4 || parts[0] !== pbkdf2Prefix) return false
  const iterations = Number(parts[1])
  if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > pbkdf2Iterations) return false
  const salt = fromHex(parts[2] ?? '')
  const expected = parts[3] ?? ''
  if (salt === null || salt.length < 8 || expected.length === 0 || expected.length % 2 !== 0 || !hexPattern.test(expected)) return false
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations, hash: 'SHA-256' },
    key,
    (expected.length / 2) * 8
  )
  return timingSafeEqualText(toHex(new Uint8Array(bits)), expected.toLowerCase())
}
