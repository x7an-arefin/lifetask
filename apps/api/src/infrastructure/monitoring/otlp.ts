import { errorMessage } from '../../core/errors/app-error.js'
import { MonitoringProvider, type MonitoringHealth, type SpanHandle, type TelemetryAttributes } from '../../core/ports/monitoring.js'

export interface OtlpOptions {
  name: string
  endpoint: string
  headers: Record<string, string>
  serviceName: string
  environment: string
  schedule: (task: Promise<unknown>) => void
  fetch?: typeof fetch
  timeoutMs?: number
  maxBuffer?: number
  flushAt?: number
}

interface KeyValue {
  key: string
  value: { stringValue: string } | { doubleValue: number } | { boolValue: boolean }
}

interface SpanRecord {
  traceId: string
  spanId: string
  name: string
  kind: number
  startTimeUnixNano: string
  endTimeUnixNano: string
  attributes: KeyValue[]
  status: { code: number; message?: string }
}

interface LogRecord {
  timeUnixNano: string
  severityNumber: number
  severityText: string
  body: { stringValue: string }
  attributes: KeyValue[]
}

const severity: Record<string, number> = { debug: 5, info: 9, warn: 13, error: 17 }

function hex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function nanos(ms: number): string {
  return `${BigInt(Math.round(ms)) * 1_000_000n}`
}

function toAttributes(attributes: TelemetryAttributes): KeyValue[] {
  return Object.entries(attributes).map(([key, value]) => ({
    key,
    value: typeof value === 'string' ? { stringValue: value } : typeof value === 'number' ? { doubleValue: value } : { boolValue: value }
  }))
}

export function parseHeaderList(value: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const pair of (value ?? '').split(',')) {
    const index = pair.indexOf('=')
    if (index > 0) headers[pair.slice(0, index).trim()] = pair.slice(index + 1).trim()
  }
  return headers
}

export class OtlpMonitoring extends MonitoringProvider {
  readonly name: string
  private spans: SpanRecord[] = []
  private logs: LogRecord[] = []
  private dropped = 0
  private lastError: string | null = null
  private readonly http: typeof fetch
  private readonly maxBuffer: number
  private readonly flushAt: number

  constructor(private readonly options: OtlpOptions) {
    super()
    this.name = options.name
    this.http = options.fetch ?? fetch
    this.maxBuffer = options.maxBuffer ?? 500
    this.flushAt = options.flushAt ?? 50
  }

  private resource(): { attributes: KeyValue[] } {
    return { attributes: toAttributes({ 'service.name': this.options.serviceName, 'deployment.environment.name': this.options.environment }) }
  }

  private buffered(): number {
    return this.spans.length + this.logs.length
  }

  private afterPush(): void {
    if (this.buffered() >= this.flushAt) this.options.schedule(this.flush())
  }

  startSpan(name: string, attributes: TelemetryAttributes = {}): SpanHandle {
    const started = Date.now()
    const collected: TelemetryAttributes = { ...attributes }
    let status: SpanRecord['status'] = { code: 1 }
    let ended = false
    return {
      setAttribute: (key, value) => {
        collected[key] = value
      },
      fail: (error) => {
        status = { code: 2, message: errorMessage(error).slice(0, 200) }
      },
      end: () => {
        if (ended) return
        ended = true
        if (this.spans.length >= this.maxBuffer) {
          this.dropped += 1
          return
        }
        this.spans.push({
          traceId: hex(16),
          spanId: hex(8),
          name,
          kind: 2,
          startTimeUnixNano: nanos(started),
          endTimeUnixNano: nanos(Date.now()),
          attributes: toAttributes(collected),
          status
        })
        this.afterPush()
      }
    }
  }

  recordError(error: unknown, attributes: TelemetryAttributes = {}): void {
    this.log('error', errorMessage(error).slice(0, 500), { ...attributes, 'exception.type': error instanceof Error ? error.name : 'Error' })
  }

  log(level: 'debug' | 'info' | 'warn' | 'error', message: string, attributes: TelemetryAttributes = {}): void {
    if (this.logs.length >= this.maxBuffer) {
      this.dropped += 1
      return
    }
    this.logs.push({
      timeUnixNano: nanos(Date.now()),
      severityNumber: severity[level] ?? 9,
      severityText: level.toUpperCase(),
      body: { stringValue: message },
      attributes: toAttributes(attributes)
    })
    this.afterPush()
  }

  private async post(path: string, body: unknown, count: number): Promise<void> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 5000)
    try {
      const response = await this.http(`${this.options.endpoint.replace(/\/$/, '')}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...this.options.headers },
        body: JSON.stringify(body),
        signal: controller.signal
      })
      if (!response.ok) {
        this.dropped += count
        this.lastError = `export returned status ${response.status}`
      } else {
        this.lastError = null
      }
    } catch (error) {
      this.dropped += count
      this.lastError = errorMessage(error)
    } finally {
      clearTimeout(timer)
    }
  }

  async flush(): Promise<void> {
    const spans = this.spans
    const logs = this.logs
    this.spans = []
    this.logs = []
    const scope = { name: this.options.serviceName }
    const tasks: Promise<void>[] = []
    if (spans.length > 0) tasks.push(this.post('/v1/traces', { resourceSpans: [{ resource: this.resource(), scopeSpans: [{ scope, spans }] }] }, spans.length))
    if (logs.length > 0) tasks.push(this.post('/v1/logs', { resourceLogs: [{ resource: this.resource(), scopeLogs: [{ scope, logRecords: logs }] }] }, logs.length))
    await Promise.all(tasks)
  }

  health(): MonitoringHealth {
    return this.lastError === null ? { state: 'ready', detail: 'exporter configured', dropped: this.dropped } : { state: 'degraded', detail: this.lastError, dropped: this.dropped }
  }
}
