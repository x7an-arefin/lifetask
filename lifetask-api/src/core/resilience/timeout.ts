import { AppError } from '../errors/app-error.js'

export async function withTimeout<T>(operation: string, ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new AppError('TIMEOUT', `${operation} timed out after ${ms}ms`))
    }, ms)
  })
  try {
    return await Promise.race([work(controller.signal), expired])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}
