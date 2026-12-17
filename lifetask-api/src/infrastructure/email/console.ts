import { AppLogger } from '../../core/logging/logger.js'
import { EmailProvider, type EmailAccepted, type EmailMessage, type EmailProviderHealth, type EmailSendOptions } from '../../core/ports/email.js'

export class ConsoleEmailProvider extends EmailProvider {
  readonly name = 'console'
  readonly confirmsDelivery = false

  constructor(private readonly logger: AppLogger) {
    super()
  }

  async send(message: EmailMessage, options: EmailSendOptions): Promise<EmailAccepted> {
    this.logger.info('email written to console provider', { to: message.to, subject: message.subject, idempotencyKey: options.idempotencyKey, bytes: message.html.length })
    return { providerMessageId: `console-${options.idempotencyKey}`, providerStatus: 'logged' }
  }

  health(): EmailProviderHealth {
    return { state: 'ready', detail: 'console provider logs messages and never delivers them' }
  }
}
