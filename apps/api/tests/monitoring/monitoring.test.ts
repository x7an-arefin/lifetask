import { describe, expect, it } from 'vitest'
import type { MonitoringProvider } from '../../src/core/ports/monitoring.js'
import { createNewRelicMonitoring } from '../../src/infrastructure/monitoring/newrelic.js'
import { NoopMonitoring } from '../../src/infrastructure/monitoring/noop.js'
import { OtlpMonitoring, parseHeaderList } from '../../src/infrastructure/monitoring/otlp.js'

interface Call {
  url: string
  headers: Record<string, string>
  body: any
}

function recorder(status = 200): { calls: Call[]; fetch: typeof fetch } {
  const calls: Call[] = []
  return {
    calls,
    fetch: async (url, init) => {
      calls.push({ url: String(url), headers: init?.headers as Record<string, string>, body: JSON.parse(String(init?.body)) })
      return new Response(null, { status })
    }
  }
}

const base = { serviceName: 'svc', environment: 'test', schedule: (task: Promise<unknown>) => void task }

describe('monitoring providers', () => {
  it('exports OTLP/HTTP JSON traces and logs with resource attributes', async () => {
    const http = recorder()
    const monitoring = new OtlpMonitoring({ ...base, name: 'otlp', endpoint: 'https://collector.test/', headers: { 'x-team': 'core' }, fetch: http.fetch })
    const span = monitoring.startSpan('lifecycle notes.create', { 'lifecycle.mode': 'write' })
    span.setAttribute('lifecycle.outcome', 'success')
    span.end()
    span.end()
    monitoring.log('warn', 'slow query', { ms: 1200 })
    monitoring.recordError(new TypeError('bad input'))
    await monitoring.flush()
    const traces = http.calls.find((call) => call.url === 'https://collector.test/v1/traces') as Call
    const logs = http.calls.find((call) => call.url === 'https://collector.test/v1/logs') as Call
    expect(traces.headers).toMatchObject({ 'content-type': 'application/json', 'x-team': 'core' })
    const spans = traces.body.resourceSpans[0].scopeSpans[0].spans
    expect(spans).toHaveLength(1)
    expect(spans[0]).toMatchObject({ name: 'lifecycle notes.create', kind: 2, status: { code: 1 } })
    expect(spans[0].traceId).toMatch(/^[a-f0-9]{32}$/)
    expect(spans[0].spanId).toMatch(/^[a-f0-9]{16}$/)
    expect(traces.body.resourceSpans[0].resource.attributes).toContainEqual({ key: 'service.name', value: { stringValue: 'svc' } })
    const records = logs.body.resourceLogs[0].scopeLogs[0].logRecords
    expect(records.map((record: { severityText: string }) => record.severityText)).toEqual(['WARN', 'ERROR'])
    expect(monitoring.health()).toMatchObject({ state: 'ready', dropped: 0 })
  })

  it('never throws when the collector is down and reports degraded health', async () => {
    const monitoring = new OtlpMonitoring({
      ...base,
      name: 'otlp',
      endpoint: 'https://collector.test',
      headers: {},
      fetch: async () => {
        throw new Error('ECONNREFUSED')
      }
    })
    monitoring.startSpan('work').end()
    await expect(monitoring.flush()).resolves.toBeUndefined()
    expect(monitoring.health()).toMatchObject({ state: 'degraded', dropped: 1 })
    const rejecting = new OtlpMonitoring({ ...base, name: 'otlp', endpoint: 'https://collector.test', headers: {}, fetch: recorder(403).fetch })
    rejecting.log('info', 'x')
    await rejecting.flush()
    expect(rejecting.health().state).toBe('degraded')
  })

  it('caps its buffer and flushes in the background at the threshold', async () => {
    const http = recorder()
    const scheduled: Promise<unknown>[] = []
    const monitoring = new OtlpMonitoring({ ...base, name: 'otlp', endpoint: 'https://collector.test', headers: {}, fetch: http.fetch, maxBuffer: 3, flushAt: 100 })
    for (let index = 0; index < 5; index += 1) monitoring.log('info', `line ${index}`)
    expect(monitoring.health().dropped).toBe(2)
    const eager = new OtlpMonitoring({ ...base, schedule: (task) => void scheduled.push(task), name: 'otlp', endpoint: 'https://collector.test', headers: {}, fetch: http.fetch, flushAt: 2 })
    eager.log('info', 'a')
    expect(scheduled).toHaveLength(0)
    eager.log('info', 'b')
    expect(scheduled).toHaveLength(1)
    await Promise.all(scheduled)
  })

  it('targets the New Relic OTLP endpoint for the region with the api-key header', async () => {
    const http = recorder()
    const monitoring = createNewRelicMonitoring('license-key-value', 'eu', { ...base, fetch: http.fetch })
    monitoring.startSpan('work').end()
    await monitoring.flush()
    expect(http.calls[0]?.url).toBe('https://otlp.eu01.nr-data.net/v1/traces')
    expect(http.calls[0]?.headers['api-key']).toBe('license-key-value')
    expect(monitoring.name).toBe('newrelic')
  })

  it('parses header lists and offers a no-op provider', async () => {
    expect(parseHeaderList('a=1, b = two=2 ,broken')).toEqual({ a: '1', b: 'two=2' })
    const noop: MonitoringProvider = new NoopMonitoring()
    noop.startSpan('x').end()
    await noop.flush()
    expect(noop.health().state).toBe('disabled')
  })
})
