export abstract class Clock {
  abstract now(): number
}

export class SystemClock extends Clock {
  now(): number {
    return Date.now()
  }
}

export class FixedClock extends Clock {
  constructor(private current: number) {
    super()
  }

  now(): number {
    return this.current
  }

  advance(ms: number): void {
    this.current += ms
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
