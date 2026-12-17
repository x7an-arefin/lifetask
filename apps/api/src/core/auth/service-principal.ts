import { z } from 'zod'
import type { Principal } from '../ports/auth.js'

const servicePrincipalPayloadSchema = z.object({
  userId: z.string().min(1).max(128),
  email: z.email().nullable().default(null),
  roles: z.array(z.string().min(1).max(32)).min(1).max(8).default(['user'])
})

const MAX_CLOCK_SKEW_MS = 60_000

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (input.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

async function importHmacKey(secret: string, usage: 'sign' | 'verify') {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [usage])
}

export async function signServicePrincipalHeaders(
  principal: { userId: string; email?: string | null; roles?: readonly string[] },
  secret: string,
  nowMs: number
): Promise<Record<string, string>> {
  const payload = toBase64Url(
    new TextEncoder().encode(
      JSON.stringify({
        userId: principal.userId,
        email: principal.email ?? null,
        roles: principal.roles && principal.roles.length > 0 ? [...principal.roles] : ['user']
      })
    )
  )
  const ts = String(nowMs)
  const key = await importHmacKey(secret, 'sign')
  const sigBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${ts}.${payload}`))
  return {
    'x-lifetask-service-principal': payload,
    'x-lifetask-service-ts': ts,
    'x-lifetask-service-signature': toBase64Url(new Uint8Array(sigBuffer))
  }
}

export async function verifyServicePrincipalHeaders(
  headers: Headers,
  secret: string | undefined,
  nowMs: number
): Promise<Principal | null> {
  if (secret === undefined || secret.length < 32) return null
  const encodedPrincipal = headers.get('x-lifetask-service-principal')
  const tsRaw = headers.get('x-lifetask-service-ts')
  const sigRaw = headers.get('x-lifetask-service-signature')
  if (encodedPrincipal === null || tsRaw === null || sigRaw === null) return null

  const tsMs = Number(tsRaw)
  if (!Number.isFinite(tsMs) || Math.abs(nowMs - tsMs) > MAX_CLOCK_SKEW_MS) return null

  const sigBytes = fromBase64Url(sigRaw)
  const payloadBytes = fromBase64Url(encodedPrincipal)
  if (sigBytes === null || payloadBytes === null) return null

  const key = await importHmacKey(secret, 'verify')
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    new Uint8Array(sigBytes),
    new TextEncoder().encode(`${tsRaw}.${encodedPrincipal}`)
  )
  if (!valid) return null

  let json: unknown
  try {
    json = JSON.parse(new TextDecoder().decode(payloadBytes))
  } catch {
    return null
  }
  const parsed = servicePrincipalPayloadSchema.safeParse(json)
  if (!parsed.success) return null

  return {
    userId: parsed.data.userId,
    email: parsed.data.email,
    roles: parsed.data.roles,
    sessionId: 'mcp-service'
  }
}
