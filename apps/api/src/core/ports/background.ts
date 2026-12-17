export abstract class BackgroundTasks {
  abstract schedule(task: Promise<unknown>): void
}
