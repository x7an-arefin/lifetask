import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, baseEnv, type TestApp } from '../support/harness.js'
import { RecordingEmail } from '../support/lifecycle-kit.js'

const secret = baseEnv.PLUNK_WEBHOOK_SECRET as string
const auth = { authorization: `Bearer ${secret}` }

function payload(emailId: string, executionId: string, event: Record<string, unknown>) {
  return { contact: { email: 'to@example.test' }, workflow: { id: 'wf_1', name: 'Delivery' }, execution: { id: executionId, startedAt: '2026-11-13T00:00:00.000Z' }, event: { emailId, messageId: 'ses-1', ...event } }
}

describe('plunk webhooks', () => {
  let app: TestApp
  let outboxId: string
  let providerId: string

  beforeEach(async () => {
    app = await createTestApp({ overrides: { email: new RecordingEmail() } })
    outboxId = await app.infrastructure.database.transaction((tx) =>
      app.infrastructure.outbox.forTransaction(tx, () => undefined).enqueueEmail({ to: 'to@example.test', subject: 'Hi', html: '<p>x</p>', category: 'test' })
    )
    await app.infrastructure.outbox.processDue()
    providerId = `provider-${outboxId}`
  })

  afterEach(async () => {
    await app.close()
  })

  const status = async (): Promise<string | undefined> => (await app.infrastructure.outbox.get(outboxId))?.status

  it('rejects requests without the shared secret', async () => {
    const body = payload(providerId, 'exec-1', { deliveredAt: '2026-11-13T00:00:05.000Z' })
    expect((await app.send('POST', '/webhooks/plunk/delivery', body)).status).toBe(401)
    expect((await app.send('POST', '/webhooks/plunk/delivery', body, { authorization: 'Bearer wrong-secret-wrong-secret-wrong' })).status).toBe(401)
    expect((await app.send('POST', '/webhooks/plunk/delivery', body, { 'x-webhook-secret': `${secret}x` })).status).toBe(401)
    expect(await status()).toBe('provider_accepted')
  })

  it('keeps email.sent distinct from delivery', async () => {
    const response = await app.send('POST', '/webhooks/plunk/sent', payload(providerId, 'exec-sent', { sentAt: '2026-11-13T00:00:01.000Z' }), auth)
    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({ accepted: true, duplicate: false, matched: true, status: 'provider_accepted' })
    expect(await status()).toBe('provider_accepted')
  })

  it('refuses a sent payload posted to the delivery endpoint', async () => {
    const response = await app.send('POST', '/webhooks/plunk/delivery', payload(providerId, 'exec-x', { sentAt: '2026-11-13T00:00:01.000Z' }), auth)
    expect(response.status).toBe(400)
    expect(await status()).toBe('provider_accepted')
  })

  it('marks the message delivered only on an authenticated email.delivery event and is idempotent', async () => {
    const body = payload(providerId, 'exec-delivery', { deliveredAt: '2026-11-13T00:00:05.000Z' })
    const first = await app.send('POST', '/webhooks/plunk/delivery', body, auth)
    expect(first.body.data).toMatchObject({ duplicate: false, matched: true, status: 'delivered' })
    const row = await app.infrastructure.outbox.get(outboxId)
    expect(row).toMatchObject({ status: 'delivered', delivered_at: Date.parse('2026-11-13T00:00:05.000Z') })

    const replay = await app.send('POST', '/webhooks/plunk/delivery', body, auth)
    expect(replay.status).toBe(200)
    expect(replay.body.data).toMatchObject({ duplicate: true })
    const events = await app.infrastructure.database.query('SELECT event_key FROM email_events')
    expect(events.rows).toHaveLength(1)
  })

  it('accepts the secret through x-webhook-secret and records unmatched events', async () => {
    const response = await app.send('POST', '/webhooks/plunk/delivery', payload('unknown-email', 'exec-unknown', { deliveredAt: '2026-11-13T00:00:05.000Z' }), { 'x-webhook-secret': secret })
    expect(response.body.data).toMatchObject({ matched: false, status: null })
    expect(await status()).toBe('provider_accepted')
  })

  it('marks permanent bounces failed and leaves transient bounces alone', async () => {
    await app.send('POST', '/webhooks/plunk/bounce', payload(providerId, 'exec-soft', { bounceType: 'Transient', transientBounce: true }), auth)
    expect(await status()).toBe('provider_accepted')
    await app.send('POST', '/webhooks/plunk/bounce', payload(providerId, 'exec-hard', { bounceType: 'Permanent', bouncedAt: '2026-11-13T00:01:00.000Z' }), auth)
    expect(await status()).toBe('failed')
  })

  it('rejects unknown event names and malformed payloads', async () => {
    expect((await app.send('POST', '/webhooks/plunk/open', payload(providerId, 'e', {}), auth)).status).toBe(404)
    expect((await app.send('POST', '/webhooks/plunk/delivery', { event: {} }, auth)).status).toBe(400)
  })
})
