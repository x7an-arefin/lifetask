import { EmailProvider, EmailSendError, type EmailAccepted, type EmailProviderHealth } from '../../core/ports/email.js'

export class DisabledEmailProvider extends EmailProvider {
  readonly name = 'disabled'
  readonly confirmsDelivery = false

  send(): Promise<EmailAccepted> {
    return Promise.reject(new EmailSendError('permanent', 'Email sending is disabled', 'EMAIL_PROVIDER_DISABLED'))
  }

  health(): EmailProviderHealth {
    return { state: 'disabled', detail: 'email provider disabled; queued messages are marked failed' }
  }
}
