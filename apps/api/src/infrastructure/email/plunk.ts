import { EmailProvider, EmailSendError, type EmailAccepted, type EmailMessage, type EmailProviderHealth, type EmailSendOptions } from '../../core/ports/email.js'

export interface PlunkOptions {
  apiKey: string
  apiUrl: string
  fetch?: typeof fetch
}

interface PlunkEnvelope {
  success?: boolean
  data?: { emails?: Array<{ email?: string; status?: string }> }
  error?: { code?: string }
}

export class PlunkEmailProvider extends EmailProvider {
  readonly name = 'plunk'
  readonly confirmsDelivery = true
  private readonly send_: typeof fetch

  constructor(private readonly options: PlunkOptions) {
    super()
    this.send_ = options.fetch ?? fetch
  }

  async send(message: EmailMessage, options: EmailSendOptions): Promise<EmailAccepted> {
    let response: Response
    try {
      response = await this.send_(`${this.options.apiUrl.replace(/\/$/, '')}/v1/send`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.options.apiKey}`,
          'content-type': 'application/json',
          'idempotency-key': options.idempotencyKey
        },
        body: JSON.stringify({ to: message.to, from: message.from, subject: message.subject, body: message.html }),
        ...(options.signal ? { signal: options.signal } : {})
      })
    } catch {
      throw new EmailSendError('transient', 'Plunk request failed before a response was received')
    }
    const payload = (await response.json().catch(() => null)) as PlunkEnvelope | null
    const code = payload?.error?.code ?? null
    if (response.status === 409 && code === 'IDEMPOTENCY_KEY_REUSED') {
      throw new EmailSendError('duplicate', 'Plunk already accepted this idempotency key', code)
    }
    if (response.status === 408 || response.status === 429 || response.status >= 500) {
      throw new EmailSendError('transient', `Plunk responded with status ${response.status}`, code)
    }
    if (!response.ok) {
      throw new EmailSendError('permanent', `Plunk rejected the request with status ${response.status}`, code)
    }
    const first = payload?.data?.emails?.[0]
    if (payload?.success !== true || !first?.email) {
      throw new EmailSendError('transient', 'Plunk returned an unexpected response shape')
    }
    const status = first.status ?? 'queued'
    if (status !== 'queued' && status !== 'sent') {
      throw new EmailSendError('permanent', `Plunk did not accept the email: ${status}`, status)
    }
    return { providerMessageId: first.email, providerStatus: status }
  }

  health(): EmailProviderHealth {
    return { state: 'ready', detail: 'plunk configured; delivery is confirmed only by webhook' }
  }
}
