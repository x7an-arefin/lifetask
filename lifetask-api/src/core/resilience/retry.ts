import { sleep } from '../../shared/time.js'

export interface BackoffPolicy {
  baseMs: number
  maxMs: number
  jitter: number
}

export type RandomSource = () => number

export function backoffDelay(attempt: number, policy: BackoffPolicy, random: RandomSource = Math.random): number {
  const exponential = Math.min(policy.maxMs, policy.baseMs * 2 ** Math.max(0, attempt - 1))
  const spread = exponential * policy.jitter
  return Math.max(0, Math.round(exponential - spread + random() * spread * 2))
}

export interface RetryOptions extends BackoffPolicy {
  attempts: number
  shouldRetry: (error: unknown) => boolean
  random?: RandomSource
  wait?: (ms: number) => Promise<void>
}

export async function retry<T>(work: (attempt: number) => Promise<T>, options: RetryOptions): Promise<T> {
  const wait = options.wait ?? sleep
  let attempt = 1
  for (;;) {
    try {
      return await work(attempt)
    } catch (error) {
      if (attempt >= options.attempts || !options.shouldRetry(error)) throw error
      await wait(backoffDelay(attempt, options, options.random))
      attempt += 1
    }
  }
}
