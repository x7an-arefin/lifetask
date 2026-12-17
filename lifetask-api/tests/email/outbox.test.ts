import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppLogger } from '../../src/core/logging/logger.js'
import { EmailSendError } from '../../src/core/ports/email.js'
import { ConsoleEmailProvider } from '../../src/infrastructure/email/console.js'
import { DisabledEmailProvider } from '../../src/infrastructure/email/disabled.js'
import { EmailOutbox } from '../../src/infrastructure/email/outbox.js'
import { PlunkEmailProvider } from '../../src/infrastructure/email/plunk.js'
import { createLifecycleKit, outboxOptions, type LifecycleKit } from '../support/lifecycle-kit.js'

async function enqueue(kit: LifecycleKit, outbox: EmailOutbox = kit.outbox): Promise<string> {
  return kit.sqlite.transaction((tx) => outbox.forTransaction(tx, () => undefined).enqueueEmail({ to: 'to@example.test', subject: 'Hello', html: '<p>Hi</p>', category: 'test' }))
}

function plunkResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('email outbox', () => {
  let kit: LifecycleKit

  beforeEach(async () => {
    kit = await createLifecycleKit()
  })

  afterEach(async () => {
    await kit.close()
  })

  it('stores accepted messages as provider_accepted, never as delivered', async () => {
    const id = await enqueue(kit)
    expect((await kit.outbox.get(id))?.status).toBe('pending')
    const summary = await kit.outbox.processDue()
    expect(summary).toMatchObject({ claimed: 1, accepted: 1 })
    const row = await kit.outbox.get(id)
    expect(row).toMatchObject({ status: 'provider_accepted', attempts: 1, provider: 'recording', provider_message_id: `provider-${id}`, delivered_at: null })
    expect(kit.email.sent[0]?.options.idempotencyKey).toBe(id)
    expect(kit.email.sent[0]?.message.from).toBe('no-reply@example.test')
  })

  it('schedules a bounded exponential retry with jitter after a transient failure', async () => {
    kit.email.onSend = async () => Promise.reject(new EmailSendError('transient', 'upstream 503'))
    const id = await enqueue(kit)
    const first = await kit.outbox.processDue()
    expect(first.retried).toBe(1)
    let row = await kit.outbox.get(id)
    expect(row).toMatchObject({ status: 'pending', attempts: 1, last_error: 'upstream 503' })
    expect(row?.next_attempt_at).toBe(kit.clock.now() + 1000)

    expect((await kit.outbox.processDue()).claimed).toBe(0)
    kit.clock.advance(1000)
    await kit.outbox.processDue()
    row = await kit.outbox.get(id)
    expect(row?.attempts).toBe(2)
    expect(row?.next_attempt_at).toBe(kit.clock.now() + 2000)
  })

  it('moves a message to dead_letter after the attempt budget is spent', async () => {
    kit.email.onSend = async () => Promise.reject(new EmailSendError('transient', 'still down'))
    const id = await enqueue(kit)
    for (let round = 0; round < 3; round += 1) {
      await kit.outbox.processDue()
      kit.clock.advance(120_000)
    }
    expect(await kit.outbox.get(id)).toMatchObject({ status: 'dead_letter', attempts: 3, last_error: 'still down' })
    expect(kit.email.sent).toHaveLength(3)
    expect((await kit.outbox.processDue()).claimed).toBe(0)
  })

  it('marks permanent rejections as failed without retrying', async () => {
    kit.email.onSend = async () => Promise.reject(new EmailSendError('permanent', 'invalid recipient', 'VALIDATION_ERROR'))
    const id = await enqueue(kit)
    expect((await kit.outbox.processDue()).failed).toBe(1)
    expect(await kit.outbox.get(id)).toMatchObject({ status: 'failed', attempts: 1 })
  })

  it('treats a reused idempotency key as an earlier acceptance', async () => {
    kit.email.onSend = async () => Promise.reject(new EmailSendError('duplicate', 'already accepted', 'IDEMPOTENCY_KEY_REUSED'))
    const id = await enqueue(kit)
    await kit.outbox.processDue()
    expect(await kit.outbox.get(id)).toMatchObject({ status: 'provider_accepted', delivered_at: null })
  })

  it('recovers messages stuck in processing and resends with the same idempotency key', async () => {
    const id = await enqueue(kit)
    await kit.sqlite.query("UPDATE email_outbox SET status = 'processing', locked_at = ?, lock_token = 'dead-worker', attempts = 1 WHERE id = ?", [kit.clock.now(), id])
    expect((await kit.outbox.processDue()).recovered).toBe(0)
    kit.clock.advance(60_001)
    const summary = await kit.outbox.processDue()
    expect(summary).toMatchObject({ recovered: 1, accepted: 1 })
    expect(kit.email.sent.map((entry) => entry.options.idempotencyKey)).toEqual([id])
    expect((await kit.outbox.get(id))?.attempts).toBe(2)
  })

  it('claims each message once under concurrent dispatch', async () => {
    const id = await enqueue(kit)
    await Promise.all([kit.outbox.processIds([id]), kit.outbox.processIds([id]), kit.outbox.processDue()])
    expect(kit.email.sent).toHaveLength(1)
  })

  it('treats a provider timeout as transient', async () => {
    kit.email.onSend = () => new Promise(() => undefined)
    const id = await enqueue(kit)
    const summary = await kit.outbox.processDue()
    expect(summary.retried).toBe(1)
    expect((await kit.outbox.get(id))?.last_error).toContain('timed out')
  })

  it('fails messages honestly when the provider is disabled', async () => {
    const outbox = new EmailOutbox(kit.database, new DisabledEmailProvider(), kit.clock, new AppLogger('error'), outboxOptions, () => undefined)
    const id = await enqueue(kit, outbox)
    await outbox.processDue()
    expect(await outbox.get(id)).toMatchObject({ status: 'failed', last_error: 'Email sending is disabled' })
  })

  it('never reports console output as delivered', async () => {
    const lines: string[] = []
    const outbox = new EmailOutbox(kit.database, new ConsoleEmailProvider(new AppLogger('info', {}, (line) => lines.push(line))), kit.clock, new AppLogger('error'), outboxOptions, () => undefined)
    const id = await enqueue(kit, outbox)
    await outbox.processDue()
    expect(await outbox.get(id)).toMatchObject({ status: 'provider_accepted', delivered_at: null, provider: 'console' })
    expect(lines.join('')).not.toContain('<p>Hi</p>')
  })
})

describe('plunk adapter', () => {
  const message = { to: 'to@example.test', from: 'from@example.test', subject: 'Hello', html: '<p>Hi</p>' }

  it('sends the documented request and maps queued to provider acceptance', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = []
    const provider = new PlunkEmailProvider({
      apiKey: 'sk_test_key',
      apiUrl: 'https://next-api.useplunk.com/',
      fetch: async (url, init) => {
        calls.push({ url: String(url), init: init ?? {} })
        return plunkResponse(200, { success: true, data: { emails: [{ contact: { id: 'cnt_1', email: message.to }, email: 'ac32f08e-c6b9-45d3-9824-a73dff1e3bbf', status: 'queued' }] } })
      }
    })
    const accepted = await provider.send(message, { idempotencyKey: 'outbox-1' })
    expect(accepted).toEqual({ providerMessageId: 'ac32f08e-c6b9-45d3-9824-a73dff1e3bbf', providerStatus: 'queued' })
    expect(calls[0]?.url).toBe('https://next-api.useplunk.com/v1/send')
    const headers = calls[0]?.init.headers as Record<string, string>
    expect(headers.authorization).toBe('Bearer sk_test_key')
    expect(headers['idempotency-key']).toBe('outbox-1')
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ to: message.to, from: message.from, subject: 'Hello', body: '<p>Hi</p>' })
    expect(provider.confirmsDelivery).toBe(true)
  })

  it.each([
    [409, { success: false, error: { code: 'IDEMPOTENCY_KEY_REUSED' } }, 'duplicate'],
    [429, { success: false, error: { code: 'RATE_LIMITED' } }, 'transient'],
    [500, { success: false }, 'transient'],
    [401, { success: false, error: { code: 'INVALID_API_KEY' } }, 'permanent'],
    [422, { success: false, error: { code: 'VALIDATION_ERROR' } }, 'permanent'],
    [200, { success: true, data: { emails: [] } }, 'transient'],
    [200, { success: true, data: { emails: [{ email: 'x', status: 'throttled' }] } }, 'permanent']
  ])('classifies status %i as %s', async (status, body, kind) => {
    const provider = new PlunkEmailProvider({ apiKey: 'sk_test_key', apiUrl: 'https://plunk.test', fetch: async () => plunkResponse(status, body) })
    await expect(provider.send(message, { idempotencyKey: 'k' })).rejects.toMatchObject({ name: 'EmailSendError', kind })
  })

  it('classifies network failures as transient and keeps the API key out of errors', async () => {
    const provider = new PlunkEmailProvider({
      apiKey: 'sk_secret_value',
      apiUrl: 'https://plunk.test',
      fetch: async () => {
        throw new Error('socket hang up for sk_secret_value')
      }
    })
    const error = await provider.send(message, { idempotencyKey: 'k' }).catch((reason: unknown) => reason as EmailSendError)
    expect(error).toMatchObject({ kind: 'transient' })
    expect((error as EmailSendError).message).not.toContain('sk_secret_value')
  })
})
