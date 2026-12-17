import { backoffDelay, type BackoffPolicy } from '../../core/resilience/retry.js'
import { sleep } from '../../shared/time.js'

export interface TransactionRetryOptions {
  maxRetries: number
  backoff: BackoffPolicy
  wait?: (ms: number) => Promise<void>
  random?: () => number
}

export const defaultTransactionRetry: TransactionRetryOptions = {
  maxRetries: 3,
  backoff: { baseMs: 25, maxMs: 1000, jitter: 0.5 }
}

export async function runWithRetry<T>(options: TransactionRetryOptions, isRetryable: (error: unknown) => boolean, attemptWork: (attempt: number) => Promise<T>): Promise<T> {
  const wait = options.wait ?? sleep
  let attempt = 1
  for (;;) {
    try {
      return await attemptWork(attempt)
    } catch (error) {
      if (attempt > options.maxRetries || !isRetryable(error)) throw error
      await wait(backoffDelay(attempt, options.backoff, options.random))
      attempt += 1
    }
  }
}

export function errorField(error: unknown, field: string): unknown {
  return typeof error === 'object' && error !== null ? (error as Record<string, unknown>)[field] : undefined
}

export function isReadStatement(sql: string): boolean {
  return /^\s*(select|with|explain|show|pragma)\b/i.test(sql)
}
