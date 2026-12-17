export type TelemetryAttributes = Record<string, string | number | boolean>

export interface SpanHandle {
  setAttribute(key: string, value: string | number | boolean): void
  fail(error: unknown): void
  end(): void
}

export interface MonitoringHealth {
  state: 'ready' | 'disabled' | 'degraded' | 'misconfigured'
  detail: string
  dropped: number
}

export abstract class MonitoringProvider {
  abstract readonly name: string
  abstract startSpan(name: string, attributes?: TelemetryAttributes): SpanHandle
  abstract recordError(error: unknown, attributes?: TelemetryAttributes): void
  abstract log(level: 'debug' | 'info' | 'warn' | 'error', message: string, attributes?: TelemetryAttributes): void
  abstract flush(): Promise<void>
  abstract health(): MonitoringHealth
}
