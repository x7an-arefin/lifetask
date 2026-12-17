import { AppError } from '../errors/app-error.js'

export type CircuitState = 'closed' | 'open' | 'half-open'

export interface CircuitBreakerOptions {
  name: string
  failureThreshold: number
  resetAfterMs: number
  now?: () => number
}

export class CircuitBreaker {
  private failures = 0
  private openedAt = 0
  private current: CircuitState = 'closed'
  private readonly now: () => number

  constructor(private readonly options: CircuitBreakerOptions) {
    this.now = options.now ?? Date.now
  }

  get state(): CircuitState {
    if (this.current === 'open' && this.now() - this.openedAt >= this.options.resetAfterMs) this.current = 'half-open'
    return this.current
  }

  async execute<T>(work: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      throw new AppError('DEPENDENCY_UNAVAILABLE', `${this.options.name} circuit is open`)
    }
    try {
      const result = await work()
      this.failures = 0
      this.current = 'closed'
      return result
    } catch (error) {
      this.failures += 1
      if (this.current === 'half-open' || this.failures >= this.options.failureThreshold) {
        this.current = 'open'
        this.openedAt = this.now()
      }
      throw error
    }
  }
}
