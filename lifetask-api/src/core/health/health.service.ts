import { Service } from 'honestjs'
import { errorMessage } from '../errors/app-error.js'
import { AuthenticationProvider } from '../ports/auth.js'
import { DatabaseProvider } from '../ports/database.js'
import { EmailProvider } from '../ports/email.js'
import { MonitoringProvider } from '../ports/monitoring.js'
import { StorageProvider } from '../ports/storage.js'
import { withTimeout } from '../resilience/timeout.js'

export type DependencyClass = 'critical' | 'feature-dependent' | 'optional'

export interface DependencyStatus {
  name: string
  provider: string
  classification: DependencyClass
  state: string
  healthy: boolean
  detail: string
}

export interface HealthReport {
  status: 'ok' | 'degraded' | 'unavailable'
  dependencies: DependencyStatus[]
}

@Service()
export class HealthService {
  constructor(
    private readonly database: DatabaseProvider,
    private readonly auth: AuthenticationProvider,
    private readonly email: EmailProvider,
    private readonly storage: StorageProvider,
    private readonly monitoring: MonitoringProvider
  ) {}

  private async probe(
    name: string,
    provider: string,
    classification: DependencyClass,
    healthyStates: readonly string[],
    check: () => Promise<{ state: string; detail: string }>
  ): Promise<DependencyStatus> {
    try {
      const result = await withTimeout(`${name} health`, 3000, () => check())
      return { name, provider, classification, state: result.state, healthy: healthyStates.includes(result.state), detail: result.detail }
    } catch (error) {
      return { name, provider, classification, state: 'unavailable', healthy: false, detail: errorMessage(error) }
    }
  }

  async check(): Promise<HealthReport> {
    const dependencies = await Promise.all([
      this.probe('database', this.database.name, 'critical', ['connected', 'degraded'], () => this.database.health()),
      this.probe('authentication', this.auth.name, 'feature-dependent', ['ready'], () => this.auth.health()),
      this.probe('storage', this.storage.name, 'feature-dependent', ['ready'], () => this.storage.health()),
      this.probe('email', this.email.name, 'feature-dependent', ['ready', 'disabled'], async () => this.email.health()),
      this.probe('monitoring', this.monitoring.name, 'optional', ['ready', 'disabled'], async () => this.monitoring.health())
    ])
    const criticalDown = dependencies.some((item) => item.classification === 'critical' && !item.healthy)
    const degraded = dependencies.some((item) => (item.classification === 'feature-dependent' && !item.healthy) || (item.classification === 'critical' && item.state === 'degraded'))
    return { status: criticalDown ? 'unavailable' : degraded ? 'degraded' : 'ok', dependencies }
  }
}
