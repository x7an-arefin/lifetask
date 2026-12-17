import { OtlpMonitoring, type OtlpOptions } from './otlp.js'

const endpoints = {
  us: 'https://otlp.nr-data.net',
  eu: 'https://otlp.eu01.nr-data.net',
  jp: 'https://otlp.jp.nr-data.net'
} as const

export type NewRelicRegion = keyof typeof endpoints

export function createNewRelicMonitoring(licenseKey: string, region: NewRelicRegion, options: Omit<OtlpOptions, 'name' | 'endpoint' | 'headers'>): OtlpMonitoring {
  return new OtlpMonitoring({ ...options, name: 'newrelic', endpoint: endpoints[region], headers: { 'api-key': licenseKey } })
}
