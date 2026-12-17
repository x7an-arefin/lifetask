export interface ScopedResource<T> {
  value: T
  dispose(): Promise<void>
}

export class RequestScope {
  private readonly resources = new Map<symbol, ScopedResource<unknown>>()
  private readonly pending = new Set<Promise<void>>()
  private closed = false

  get open(): boolean {
    return !this.closed
  }

  resource<T>(key: symbol, create: () => ScopedResource<T>): T {
    const existing = this.resources.get(key) as ScopedResource<T> | undefined
    if (existing !== undefined) return existing.value
    const created = create()
    this.resources.set(key, created)
    return created.value
  }

  track(task: Promise<unknown>): void {
    this.pending.add(
      task.then(
        () => undefined,
        () => undefined
      )
    )
  }

  async close(): Promise<void> {
    while (this.pending.size > 0) {
      const tasks = [...this.pending]
      await Promise.all(tasks)
      for (const task of tasks) this.pending.delete(task)
    }
    this.closed = true
    const resources = [...this.resources.values()]
    this.resources.clear()
    await Promise.allSettled(resources.map((resource) => resource.dispose()))
  }
}
