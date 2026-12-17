import { describe, expect, it } from 'vitest'
import { redact, AppLogger } from '../../src/core/logging/logger.js'
import { CircuitBreaker } from '../../src/core/resilience/circuit-breaker.js'
import { backoffDelay, retry } from '../../src/core/resilience/retry.js'
import { withTimeout } from '../../src/core/resilience/timeout.js'
import { timingSafeEqualText } from '../../src/shared/crypto.js'

describe('resilience primitives', () => {
  it('bounds exponential backoff and jitter', () => {
    const policy = { baseMs: 100, maxMs: 1000, jitter: 0.2 }
    expect(backoffDelay(1, policy, () => 0.5)).toBe(100)
    expect(backoffDelay(3, policy, () => 0.5)).toBe(400)
    expect(backoffDelay(10, policy, () => 0.5)).toBe(1000)
    expect(backoffDelay(2, policy, () => 0)).toBe(160)
    expect(backoffDelay(2, policy, () => 1)).toBe(240)
    for (let index = 0; index < 50; index += 1) {
      const delay = backoffDelay(4, policy)
      expect(delay).toBeGreaterThanOrEqual(640)
      expect(delay).toBeLessThanOrEqual(960)
    }
  })

  it('retries only retryable errors within the attempt budget', async () => {
    let calls = 0
    const waits: number[] = []
    const options = { attempts: 3, baseMs: 10, maxMs: 100, jitter: 0, shouldRetry: (error: unknown) => (error as Error).message === 'again', wait: async (ms: number) => void waits.push(ms) }
    await expect(
      retry(async () => {
        calls += 1
        throw new Error('again')
      }, options)
    ).rejects.toThrowError('again')
    expect(calls).toBe(3)
    expect(waits).toEqual([10, 20])
    calls = 0
    await expect(
      retry(async () => {
        calls += 1
        throw new Error('fatal')
      }, options)
    ).rejects.toThrowError('fatal')
    expect(calls).toBe(1)
  })

  it('opens the circuit after repeated failures and probes after the reset window', async () => {
    let now = 0
    const breaker = new CircuitBreaker({ name: 'dep', failureThreshold: 2, resetAfterMs: 1000, now: () => now })
    const fail = () => breaker.execute(async () => Promise.reject(new Error('down')))
    await expect(fail()).rejects.toThrowError('down')
    await expect(fail()).rejects.toThrowError('down')
    expect(breaker.state).toBe('open')
    await expect(breaker.execute(async () => 'never')).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' })
    now = 1000
    expect(breaker.state).toBe('half-open')
    await expect(fail()).rejects.toThrowError('down')
    expect(breaker.state).toBe('open')
    now = 2000
    expect(await breaker.execute(async () => 'ok')).toBe('ok')
    expect(breaker.state).toBe('closed')
  })

  it('aborts work that exceeds its timeout', async () => {
    let aborted = false
    await expect(
      withTimeout('slow call', 20, (signal) => {
        signal.addEventListener('abort', () => {
          aborted = true
        })
        return new Promise(() => undefined)
      })
    ).rejects.toMatchObject({ code: 'TIMEOUT' })
    expect(aborted).toBe(true)
    expect(await withTimeout('fast call', 100, async () => 7)).toBe(7)
  })

  it('compares secrets without early exit on content', async () => {
    expect(await timingSafeEqualText('secret-value', 'secret-value')).toBe(true)
    expect(await timingSafeEqualText('secret-value', 'secret-valuf')).toBe(false)
    expect(await timingSafeEqualText('secret-value', 'secret')).toBe(false)
    expect(await timingSafeEqualText('', '')).toBe(true)
  })

  it('redacts secrets from structured logs', () => {
    const lines: string[] = []
    new AppLogger('info', {}, (line) => lines.push(line)).info('configured', {
      apiKey: 'sk_live',
      nested: { authorization: 'Bearer abc', password: 'p', safe: 'visible' },
      cookie: 'session=abc',
      error: new Error('boom')
    })
    const line = lines.join('')
    expect(line).not.toMatch(/sk_live|Bearer abc|session=abc|"p"/)
    expect(line).toContain('visible')
    expect(redact({ token: 't', list: [{ secret: 's' }] })).toEqual({ token: '[REDACTED]', list: [{ secret: '[REDACTED]' }] })
  })
})
