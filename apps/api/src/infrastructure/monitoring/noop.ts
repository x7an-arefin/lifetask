import { MonitoringProvider, type MonitoringHealth, type SpanHandle } from '../../core/ports/monitoring.js'

const span: SpanHandle = {
  setAttribute() {
    return undefined
  },
  fail() {
    return undefined
  },
  end() {
    return undefined
  }
}

export class NoopMonitoring extends MonitoringProvider {
  readonly name = 'none'

  startSpan(): SpanHandle {
    return span
  }

  recordError(): void {
    return undefined
  }

  log(): void {
    return undefined
  }

  async flush(): Promise<void> {
    return undefined
  }

  health(): MonitoringHealth {
    return { state: 'disabled', detail: 'monitoring disabled', dropped: 0 }
  }
}
