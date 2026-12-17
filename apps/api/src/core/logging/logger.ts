export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

const order: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }
const secretKey = /(secret|token|password|authorization|cookie|api[-_]?key|license)/i

export type LogFields = Record<string, unknown>
export type LogSink = (line: string, level: LogLevel) => void

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1))
  if (value instanceof Error) return { name: value.name, message: value.message }
  const output: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    output[key] = secretKey.test(key) ? '[REDACTED]' : redact(entry, depth + 1)
  }
  return output
}

const defaultSink: LogSink = (line, level) => {
  if (level === 'error' || level === 'warn') console.error(line)
  else console.log(line)
}

export class AppLogger {
  constructor(
    private readonly level: LogLevel = 'info',
    private readonly base: LogFields = {},
    private readonly sink: LogSink = defaultSink
  ) {}

  child(fields: LogFields): AppLogger {
    return new AppLogger(this.level, { ...this.base, ...fields }, this.sink)
  }

  debug(message: string, fields: LogFields = {}): void {
    this.write('debug', message, fields)
  }

  info(message: string, fields: LogFields = {}): void {
    this.write('info', message, fields)
  }

  warn(message: string, fields: LogFields = {}): void {
    this.write('warn', message, fields)
  }

  error(message: string, fields: LogFields = {}): void {
    this.write('error', message, fields)
  }

  private write(level: LogLevel, message: string, fields: LogFields): void {
    if (order[level] < order[this.level]) return
    const entry = { level, message, time: new Date().toISOString(), ...(redact({ ...this.base, ...fields }) as LogFields) }
    this.sink(JSON.stringify(entry), level)
  }
}
